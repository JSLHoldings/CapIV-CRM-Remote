import test from "node:test"
import assert from "node:assert/strict"
import {
  checkAccess,
  resolveIANProfile,
  SAMPLE_ELIGIBLE_PROFILE,
  SAMPLE_SUBJECT,
  type IANProfile,
  type IANResolver,
} from "../lib/ian-access.ts"
import { ACTIONS, authorize, canAccessCase } from "../lib/workspace-authz.ts"
import { normalizeCaseRecord, toClientView } from "../lib/case-record.ts"
import {
  applyMissingDocumentPenalties,
  calculateTriFactorScore,
  checkForeignEquityBoundary,
  type TriFactorPayload,
} from "../lib/capital-intelligence/engine.ts"
import {
  createSeedCases,
  evaluateCase,
  queueCounts,
  releaseMatch,
  setForeignRatio,
  setManualHold,
  validateAudit,
  verifyIntake,
} from "../lib/capital-intelligence/command-center.ts"
import {
  DEFAULT_MANDATE,
  OPPORTUNITIES,
  mandateVector,
  nextVerificationState,
  rankMatches,
  scoreMatch,
} from "../lib/capital-intelligence/workspace.ts"
import {
  checkHandoffInvariant,
  decide,
  findForbiddenLayer1Fields,
  publishDossier,
  reviseDossier,
  scoreDimensions,
  seedDossier,
} from "../lib/capital-intelligence/signalgate.ts"

test("SignalGate: Layer 1 rejects score/decision fields and claims without spans", async () => {
  assert.deepEqual(findForbiddenLayer1Fields({ claims: [{ readiness_score: 90 }] }), ["claims.0.readiness_score"])
  const bad = seedDossier()
  bad.claims[0] = { ...bad.claims[0], span: null }
  const result = await publishDossier(bad)
  assert.equal(result.ok, false)
})

test("SignalGate: handoff fails closed on unapproved, tampered, or superseded dossiers", async () => {
  const draft = await publishDossier(seedDossier())
  assert.ok(draft.ok)
  assert.equal((await checkHandoffInvariant(draft.published, draft.published.hash, 1)).ok, false)

  const approved = await publishDossier({ ...seedDossier(), approved: true, approvedBy: "reviewer" })
  assert.ok(approved.ok)
  const { published } = approved
  assert.equal((await checkHandoffInvariant(published, published.hash, 1)).ok, true)

  const tampered = { ...published, dossier: { ...published.dossier, stage: "Active Offering" as const, gaps: [] } }
  assert.equal((await checkHandoffInvariant(tampered, published.hash, 1)).ok, false)
  assert.equal((await checkHandoffInvariant(published, published.hash, 2)).ok, false)
  assert.equal(reviseDossier(published.dossier, {}).approved, false)
})

test("SignalGate: hard stop forces PASS; GO requires thresholds and senior approval", () => {
  const dossier = seedDossier()
  const strong = { Completeness: 90, "Evidence Integrity": 80, "Counterparty Clarity": 90, "Economics Readiness": 80, "Risk Transparency": 80, "CapIV Alignment": 85, Freshness: 90 }
  const reviewed = dossier.claims.map((c) => ({ ...c, reviewed: true }))
  const base = { dimensions: strong, stage: dossier.stage, claims: reviewed }

  assert.equal(decide({ ...base, hardStops: ["Prohibited fit"], seniorApproval: true }).decision, "PASS")
  const pending = decide({ ...base, hardStops: [], seniorApproval: false })
  assert.equal(pending.recommendation, "GO")
  assert.equal(pending.decision, "FOLLOW-UP")
  assert.equal(decide({ ...base, hardStops: [], seniorApproval: true }).decision, "GO")
  assert.equal(decide({ ...base, dimensions: scoreDimensions(dossier), hardStops: [], seniorApproval: true }).decision, "FOLLOW-UP")
})

const resolveTo =
  (profile: IANProfile): IANResolver =>
  async () => ({ ok: true, profile })

test("resolver unavailable denies access", async () => {
  assert.deepEqual(await resolveIANProfile(SAMPLE_SUBJECT), { ok: false, reason: "unavailable" })
  assert.deepEqual(await checkAccess(SAMPLE_SUBJECT), { allowed: false, reason: "unavailable" })
})

test("draft, suspended and no-consent profiles are denied", async () => {
  const cases: [Partial<IANProfile>, string][] = [
    [{ profileStatus: "draft" }, "profile_not_submitted"],
    [{ accountStatus: "suspended" }, "account_suspended"],
    [{ assessmentConsent: false }, "consent_missing"],
  ]
  for (const [override, reason] of cases) {
    const decision = await checkAccess(
      SAMPLE_SUBJECT,
      undefined,
      resolveTo({ ...SAMPLE_ELIGIBLE_PROFILE, ...override }),
    )
    assert.deepEqual(decision, { allowed: false, reason })
  }
})

test("active, submitted, consented profile is allowed", async () => {
  const decision = await checkAccess(SAMPLE_SUBJECT, undefined, resolveTo(SAMPLE_ELIGIBLE_PROFILE))
  assert.deepEqual(decision, { allowed: true })
})

test("pending admission and unpaid membership do not block eligibility", async () => {
  const withExtras = {
    ...SAMPLE_ELIGIBLE_PROFILE,
    networkAdmission: "pending",
    paidMembership: false,
  } as IANProfile
  assert.deepEqual(await checkAccess(SAMPLE_SUBJECT, undefined, resolveTo(withExtras)), { allowed: true })
})

test("browser-supplied profile ID, email, consent and paid flags are ignored", async () => {
  const forged = {
    coreProfileId: "forged",
    email: "attacker@example.com",
    assessmentConsent: true,
    accountStatus: "active",
    paid: true,
  }
  const denied = await checkAccess(
    SAMPLE_SUBJECT,
    forged,
    resolveTo({ ...SAMPLE_ELIGIBLE_PROFILE, assessmentConsent: false }),
  )
  assert.deepEqual(denied, { allowed: false, reason: "consent_missing" })

  const allowed = await checkAccess(
    SAMPLE_SUBJECT,
    { accountStatus: "suspended", assessmentConsent: false },
    resolveTo(SAMPLE_ELIGIBLE_PROFILE),
  )
  assert.deepEqual(allowed, { allowed: true })

  assert.deepEqual(await checkAccess(null, forged, resolveTo(SAMPLE_ELIGIBLE_PROFILE)), {
    allowed: false,
    reason: "unauthenticated",
  })
})

test("client and prospect requests to consultant routes return 403", () => {
  for (const role of ["client", "prospect"] as const) {
    for (const action of ACTIONS) {
      const result = authorize(role, action, {
        consultantId: "c1",
        assignedConsultantIds: ["c1"],
      })
      assert.equal(result.status, 403, `${role} / ${action}`)
    }
  }
})

test("consultant cannot open an unassigned case", () => {
  assert.equal(canAccessCase("consultant", "c1", { assignedConsultantIds: ["c2"] }).allowed, false)
  assert.equal(canAccessCase("consultant", "c1", { assignedConsultantIds: ["c1"] }).allowed, true)
})

test("internal notes and evidence decisions do not appear in client-facing output", () => {
  const record = normalizeCaseRecord({
    id: "case-1",
    ownerRole: "client",
    summary: "Public summary",
    internalNotes: ["secret-note"],
    evidenceDecisions: [{ evidenceId: "e1", decision: "secret-decision" }],
  })
  const serialized = JSON.stringify(toClientView(record))
  assert.ok(!serialized.includes("secret-note"))
  assert.ok(!serialized.includes("secret-decision"))
  assert.ok(!serialized.includes("internalNotes"))
  assert.ok(!serialized.includes("evidenceDecisions"))
})

test("existing founder records are flagged as test records", () => {
  const founder = normalizeCaseRecord({
    id: "f1",
    ownerRole: "founder",
    summary: "",
    internalNotes: [],
    evidenceDecisions: [],
  })
  assert.equal(founder.isTestRecord, true)
  assert.equal(founder.coreProfileId, undefined)
})

const basePayload = (foreignRatio: number, jurisdiction = "PH"): TriFactorPayload => ({
  financials: { proformaStressFactor: 0.8, dscr: 1.5, valuationVariance: 0.1, collateralRatio: 0.9 },
  sponsor: { criminalFraudConviction: false, pepSanctionFlags: false, verifiedTvpi: 1 },
  governance: { vetoRights: true, foreignRatio, auditedByTier1: true, cadence: "quarterly" },
  jurisdiction,
})

test("Philippine 40% foreign equity boundary: 39.9% and 40.0% pass, 40.1% blocks", () => {
  assert.equal(checkForeignEquityBoundary("PH", 0.399).pass, true)
  assert.equal(checkForeignEquityBoundary("PH", 0.4).pass, true)
  assert.equal(checkForeignEquityBoundary("PH", 0.401).pass, false)
  assert.equal(checkForeignEquityBoundary("US", 0.6).pass, true)
})

test("exceeding the foreign equity ceiling removes the statutory score", () => {
  const pass = calculateTriFactorScore(basePayload(0.399))
  const block = calculateTriFactorScore(basePayload(0.401))
  assert.equal(pass.pillarC - block.pillarC, 90)
  assert.equal(block.boundary.pass, false)
})

test("fraud or sanction flags drop sponsor integrity to zero", () => {
  const flagged = basePayload(0.3)
  flagged.sponsor.pepSanctionFlags = true
  assert.equal(calculateTriFactorScore(flagged).pillarB, 0)
  const convicted = basePayload(0.3)
  convicted.sponsor.criminalFraudConviction = true
  assert.equal(calculateTriFactorScore(convicted).pillarB, 0)
})

test("scoring is stable for a fixed mock deal and missing documents lower it", () => {
  const base = calculateTriFactorScore(basePayload(0.399))
  assert.equal(base.total, calculateTriFactorScore(basePayload(0.399)).total)
  const penalized = applyMissingDocumentPenalties(base, ["capTable"])
  assert.equal(base.pillarC - penalized.pillarC, Math.min(75, base.pillarC))
})

test("workspace matching blocks PH deals above the 40% foreign equity ceiling", () => {
  const mandate = { ...DEFAULT_MANDATE, regions: ["US", "CA", "PH"] as ("US" | "CA" | "PH")[] }
  const pass = scoreMatch(mandate, OPPORTUNITIES.find((o) => o.id === "o4")!)
  const block = scoreMatch(mandate, OPPORTUNITIES.find((o) => o.id === "o5")!)
  assert.equal(pass.boundary.pass, true)
  assert.ok(pass.score > 0)
  assert.equal(block.boundary.pass, false)
  assert.equal(block.score, 0)
})

test("workspace matching scores zero outside the geographic mandate and ranks descending", () => {
  const ranked = rankMatches(DEFAULT_MANDATE)
  for (const r of ranked.filter((m) => m.opportunity.region === "PH")) assert.equal(r.score, 0)
  for (let i = 1; i < ranked.length; i++) assert.ok(ranked[i - 1].score >= ranked[i].score)
})

test("match score multiplies similarity by the square of the governance weight", () => {
  const mandate = DEFAULT_MANDATE
  const m = scoreMatch(mandate, OPPORTUNITIES.find((o) => o.id === "o1")!)
  assert.ok(Math.abs(m.governanceFactor - m.governanceWeight ** 2) < 1e-9)
  assert.ok(Math.abs(m.score - m.similarity * m.governanceWeight ** 2) < 1e-9)
})

test("command center: release needs intake, audit and no holds; steps cannot be skipped", () => {
  const [falcon] = createSeedCases()
  assert.equal(evaluateCase(falcon).canRelease, false)
  assert.equal(validateAudit(falcon).auditValidated, false)
  assert.equal(releaseMatch(falcon).matchReleased, false)

  const ready = validateAudit(verifyIntake(falcon))
  assert.equal(evaluateCase(ready).canRelease, true)
  assert.equal(releaseMatch(setManualHold(ready, true)).matchReleased, false)
  assert.equal(releaseMatch(ready).matchReleased, true)
  assert.equal(setManualHold(releaseMatch(ready), true).matchReleased, false)
})

test("command center: PH 40.1% freezes and cannot be released; a freeze revokes a released match", () => {
  const cases = createSeedCases()
  const pearl03 = validateAudit(verifyIntake(cases[1]))
  const pearl09 = validateAudit(verifyIntake(cases[2]))
  assert.equal(evaluateCase(pearl09).frozen, true)
  assert.equal(releaseMatch(pearl09).matchReleased, false)

  const released = releaseMatch(pearl03)
  assert.equal(released.matchReleased, true)
  const frozen = setForeignRatio(released, 0.401)
  assert.equal(evaluateCase(frozen).frozen, true)
  assert.equal(frozen.matchReleased, false)
  assert.equal(evaluateCase(setForeignRatio(frozen, 0.4)).frozen, false)
})

test("command center: fraud or PEP flag drops sponsor score and blocks release", () => {
  const flagged = validateAudit(verifyIntake(createSeedCases()[3]))
  const e = evaluateCase(flagged)
  assert.equal(e.score.pillarB, 0)
  assert.equal(e.canRelease, false)
  assert.equal(releaseMatch(flagged).matchReleased, false)
  assert.equal(queueCounts(createSeedCases()).warningFlags, 1)
})

test("mandate vector and verification flow are deterministic", () => {
  assert.deepEqual(mandateVector(DEFAULT_MANDATE), [0.05, 0.25, 0.4, 1, 1, 0])
  assert.equal(nextVerificationState("Not started"), "In review")
  assert.equal(nextVerificationState("In review"), "Cleared")
  assert.equal(nextVerificationState("Cleared"), "Cleared")
})
