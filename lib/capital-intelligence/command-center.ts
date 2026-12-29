import {
  calculateTriFactorScore,
  checkForeignEquityBoundary,
  type TriFactorPayload,
  type TriFactorResult,
} from "./engine.ts"

export type StepKey = "intake" | "audit" | "ceiling" | "match"

export const ADMIN_STEPS: { key: StepKey; step: string; trigger: string; layer: string; focus: string }[] = [
  {
    key: "intake",
    step: "1. Intake verify",
    trigger: "System flags bad-actor check",
    layer: "EQ layer",
    focus: "Admins verify international litigation matches and PEP lists.",
  },
  {
    key: "audit",
    step: "2. Audit validation",
    trigger: "JSON structure check",
    layer: "IQ layer",
    focus: "Confirm OCR extraction models mapped pro-forma sheets correctly.",
  },
  {
    key: "ceiling",
    step: "3. Cap ceiling",
    trigger: "Automated ratio check",
    layer: "Boundary check",
    focus: "Enforce the 40% foreign equity line on nationalized PH assets.",
  },
  {
    key: "match",
    step: "4. Final match",
    trigger: "Manual match confirmation",
    layer: "Human-in-the-loop",
    focus: "Release the secure data communication bridge to tenants.",
  },
]

export interface QueueCase {
  id: string
  codename: string
  kind: "Member intake" | "Opportunity"
  payload: TriFactorPayload
  intakeVerified: boolean
  auditValidated: boolean
  matchReleased: boolean
  manualHold: boolean
  eqScore: number
  eqNote: string
}

export type StepState = "done" | "current" | "locked" | "blocked"

export interface CaseEvaluation {
  score: TriFactorResult
  frozen: boolean
  freezeReason: string | null
  sponsorFlagged: boolean
  steps: Record<StepKey, StepState>
  canRelease: boolean
  releaseBlockers: string[]
}

export function evaluateCase(c: QueueCase): CaseEvaluation {
  const score = calculateTriFactorScore(c.payload)
  const boundary = checkForeignEquityBoundary(c.payload.jurisdiction, c.payload.governance.foreignRatio)
  const frozen = !boundary.pass
  const sponsorFlagged = score.sponsorOverride

  const releaseBlockers: string[] = []
  if (frozen && boundary.reason) releaseBlockers.push(boundary.reason)
  if (sponsorFlagged) releaseBlockers.push("Active fraud or PEP flag: sponsor integrity is overridden to 0.")
  if (c.manualHold) releaseBlockers.push("EQ manual override is holding this match.")
  if (!c.intakeVerified) releaseBlockers.push("Intake verification not complete.")
  if (!c.auditValidated) releaseBlockers.push("Audit validation not complete.")

  const canRelease = releaseBlockers.length === 0 && !c.matchReleased

  const intake: StepState = c.intakeVerified ? "done" : "current"
  const audit: StepState = c.auditValidated ? "done" : c.intakeVerified ? "current" : "locked"
  const ceiling: StepState = frozen ? "blocked" : c.auditValidated ? "done" : "locked"
  const match: StepState = c.matchReleased
    ? "done"
    : frozen || sponsorFlagged || c.manualHold
      ? "blocked"
      : canRelease
        ? "current"
        : "locked"

  return {
    score,
    frozen,
    freezeReason: boundary.reason,
    sponsorFlagged,
    steps: { intake, audit, ceiling, match },
    canRelease,
    releaseBlockers,
  }
}

export function verifyIntake(c: QueueCase): QueueCase {
  return c.intakeVerified ? c : { ...c, intakeVerified: true }
}

export function validateAudit(c: QueueCase): QueueCase {
  return c.intakeVerified && !c.auditValidated ? { ...c, auditValidated: true } : c
}

export function releaseMatch(c: QueueCase): QueueCase {
  return evaluateCase(c).canRelease ? { ...c, matchReleased: true } : c
}

export function setManualHold(c: QueueCase, hold: boolean): QueueCase {
  return { ...c, manualHold: hold, matchReleased: hold ? false : c.matchReleased }
}

export function setForeignRatio(c: QueueCase, ratio: number): QueueCase {
  const next: QueueCase = {
    ...c,
    payload: { ...c.payload, governance: { ...c.payload.governance, foreignRatio: ratio } },
  }
  return evaluateCase(next).frozen ? { ...next, matchReleased: false } : next
}

export function queueCounts(cases: QueueCase[]) {
  const evaluated = cases.map((c) => ({ c, e: evaluateCase(c) }))
  return {
    pendingIntake: evaluated.filter(({ c }) => !c.intakeVerified).length,
    pendingAudit: evaluated.filter(({ c }) => c.intakeVerified && !c.auditValidated).length,
    warningFlags: evaluated.filter(({ e }) => e.sponsorFlagged).length,
    frozen: evaluated.filter(({ e }) => e.frozen).length,
  }
}

const basePayload = (jurisdiction: string, foreignRatio: number): TriFactorPayload => ({
  financials: { proformaStressFactor: 0.8, dscr: 1.5, valuationVariance: 0.1, collateralRatio: 0.9 },
  sponsor: { criminalFraudConviction: false, pepSanctionFlags: false, verifiedTvpi: 1 },
  governance: { vetoRights: true, foreignRatio, auditedByTier1: true, cadence: "quarterly" },
  jurisdiction,
})

const seed = (id: string, codename: string, kind: QueueCase["kind"], payload: TriFactorPayload): QueueCase => ({
  id,
  codename,
  kind,
  payload,
  intakeVerified: false,
  auditValidated: false,
  matchReleased: false,
  manualHold: false,
  eqScore: 70,
  eqNote: "",
})

// Anonymized sample queue. A live queue would be read from Supabase under tenant-scoped RLS.
export function createSeedCases(): QueueCase[] {
  const flagged = basePayload("CA", 0)
  flagged.sponsor.pepSanctionFlags = true
  return [
    seed("c1", "Falcon-14", "Opportunity", basePayload("US", 0)),
    seed("c2", "Pearl-03", "Opportunity", basePayload("PH", 0.35)),
    seed("c3", "Pearl-09", "Opportunity", basePayload("PH", 0.401)),
    seed("c4", "Member-A118", "Member intake", flagged),
  ]
}
