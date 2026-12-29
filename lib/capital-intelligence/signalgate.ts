// CapIV SignalGate SPEC-001 v1.2 — two-layer logic (T1-safe: no proprietary weights or rule-pack content).

export const RECONCILIATION_STATUSES = [
  "Exact Support",
  "Qualified Support",
  "Partial Support",
  "Calculation Required",
  "Conflicting",
  "Unsupported",
] as const
export type ReconciliationStatus = (typeof RECONCILIATION_STATUSES)[number]

export const VERIFICATION_LEVELS = [
  "Claimed",
  "Sponsor-Corroborated",
  "Document-Verified",
  "Independently Verified",
] as const
export type VerificationLevel = (typeof VERIFICATION_LEVELS)[number]

export const EVIDENCE_GRADES = ["A", "B", "C", "D", "E"] as const
export type EvidenceGrade = (typeof EVIDENCE_GRADES)[number]

export const CLAIM_FAMILIES = [
  "Identity",
  "Transaction",
  "Financial",
  "Performance",
  "Market",
  "Operational",
  "Legal/Compliance",
  "Forward-Looking",
  "Risk Disclosure",
] as const

export const READINESS_DIMENSIONS = [
  "Completeness",
  "Evidence Integrity",
  "Counterparty Clarity",
  "Economics Readiness",
  "Risk Transparency",
  "CapIV Alignment",
  "Freshness",
] as const
export type Dimension = (typeof READINESS_DIMENSIONS)[number]

export const OPPORTUNITY_STAGES = [
  "Strategy/Market Update",
  "Teaser/Preliminary Opportunity",
  "Active Offering",
  "OM/PPM/Pitch Deck",
  "Diligence Response",
  "Investor/Operating Update",
] as const
export type OpportunityStage = (typeof OPPORTUNITY_STAGES)[number]

export type GapPriority = "P0" | "P1" | "P2" | "P3"

export interface SourceSpan {
  artifactId: string
  segmentId: string
  startChar: number
  endChar: number
}

export interface AtomicClaim {
  id: string
  family: (typeof CLAIM_FAMILIES)[number]
  text: string
  span: SourceSpan | null
  reconciliation: ReconciliationStatus
  verification: VerificationLevel
  grade: EvidenceGrade
  critical: boolean
  reviewed: boolean
}

export interface Gap {
  id: string
  priority: GapPriority
  description: string
}

export interface EvidenceDossier {
  id: string
  version: number
  stage: OpportunityStage
  claims: AtomicClaim[]
  gaps: Gap[]
  approved: boolean
  approvedBy: string | null
}

export interface PublishedDossier {
  dossier: EvidenceDossier
  hash: string
}

const FORBIDDEN_LAYER1_FIELDS = [
  "readiness_score",
  "readinessScore",
  "score",
  "recommendation",
  "decision",
  "mandate_match",
  "suitability",
] as const

export function findForbiddenLayer1Fields(value: unknown, path = ""): string[] {
  if (!value || typeof value !== "object") return []
  const hits: string[] = []
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const here = path ? `${path}.${key}` : key
    if ((FORBIDDEN_LAYER1_FIELDS as readonly string[]).includes(key)) hits.push(here)
    hits.push(...findForbiddenLayer1Fields(child, here))
  }
  return hits
}

export function validateClaim(claim: AtomicClaim): string[] {
  const errors: string[] = []
  if (!claim.span) errors.push(`${claim.id}: missing source span`)
  else if (claim.span.endChar <= claim.span.startChar) errors.push(`${claim.id}: invalid source span`)
  if (!claim.text.trim()) errors.push(`${claim.id}: empty verbatim text`)
  return errors
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`
  if (value && typeof value === "object") {
    const entries = Object.keys(value as object)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`)
    return `{${entries.join(",")}}`
  }
  return JSON.stringify(value)
}

export async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text)
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("")
}

export type PublishResult = { ok: true; published: PublishedDossier } | { ok: false; errors: string[] }

export async function publishDossier(dossier: EvidenceDossier): Promise<PublishResult> {
  const errors = [
    ...findForbiddenLayer1Fields(dossier).map((f) => `Layer 1 dossier contains forbidden field: ${f}`),
    ...dossier.claims.flatMap(validateClaim),
  ]
  if (errors.length) return { ok: false, errors }
  const frozen = structuredClone(dossier)
  return { ok: true, published: { dossier: frozen, hash: await sha256(canonicalJson(frozen)) } }
}

export function reviseDossier(previous: EvidenceDossier, changes: Partial<EvidenceDossier>): EvidenceDossier {
  return { ...structuredClone(previous), ...changes, version: previous.version + 1, approved: false, approvedBy: null }
}

export type HandoffResult =
  | { ok: true; handoff: { dossierId: string; version: number; hash: string; approvedBy: string } }
  | { ok: false; reason: string }

export async function checkHandoffInvariant(
  published: PublishedDossier,
  expectedHash: string,
  latestVersion: number,
): Promise<HandoffResult> {
  const { dossier } = published
  if (!dossier.approved || !dossier.approvedBy) return { ok: false, reason: "Dossier not approved by a CapIV reviewer" }
  if (dossier.version !== latestVersion) return { ok: false, reason: "Dossier version superseded" }
  const actual = await sha256(canonicalJson(dossier))
  if (actual !== expectedHash || actual !== published.hash) return { ok: false, reason: "SHA-256 hash mismatch" }
  return { ok: true, handoff: { dossierId: dossier.id, version: dossier.version, hash: actual, approvedBy: dossier.approvedBy } }
}

const RECON_CREDIT: Record<ReconciliationStatus, number> = {
  "Exact Support": 1,
  "Qualified Support": 0.75,
  "Partial Support": 0.5,
  "Calculation Required": 0.4,
  Conflicting: 0,
  Unsupported: 0,
}
const VERIFICATION_CREDIT: Record<VerificationLevel, number> = {
  Claimed: 0.25,
  "Sponsor-Corroborated": 0.5,
  "Document-Verified": 0.85,
  "Independently Verified": 1,
}

const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0)
const pct = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 100)

export function scoreDimensions(dossier: EvidenceDossier): Record<Dimension, number> {
  const { claims, gaps } = dossier
  const gapPenalty = gaps.reduce((sum, g) => sum + ({ P0: 0.3, P1: 0.15, P2: 0.08, P3: 0.03 }[g.priority]), 0)
  const family = (f: AtomicClaim["family"]) => claims.filter((c) => c.family === f)
  const support = (list: AtomicClaim[]) => average(list.map((c) => RECON_CREDIT[c.reconciliation]))
  return {
    Completeness: pct(1 - gapPenalty),
    "Evidence Integrity": pct(average(claims.map((c) => RECON_CREDIT[c.reconciliation] * VERIFICATION_CREDIT[c.verification]))),
    "Counterparty Clarity": pct(support(family("Identity"))),
    "Economics Readiness": pct(support([...family("Financial"), ...family("Transaction")])),
    "Risk Transparency": pct(family("Risk Disclosure").length ? support(family("Risk Disclosure")) : 0.4),
    "CapIV Alignment": pct(claims.some((c) => c.reconciliation === "Conflicting") ? 0.5 : 0.85),
    Freshness: pct(dossier.stage === "Strategy/Market Update" ? 0.5 : 0.9),
  }
}

// Symbolic equal weighting; production weights live in the rule_pack table (trade secret).
export function readinessScore(dimensions: Record<Dimension, number>): number {
  return Math.round(average(Object.values(dimensions)))
}

export const HARD_STOP_CATEGORIES = [
  "Confirmed identity / compliance failure",
  "Material contradiction not credibly remediable",
  "Prohibited fit",
] as const
export type HardStop = (typeof HARD_STOP_CATEGORIES)[number]

export type Decision = "PASS" | "FOLLOW-UP" | "GO"

export interface DecisionInput {
  dimensions: Record<Dimension, number>
  hardStops: HardStop[]
  stage: OpportunityStage
  claims: AtomicClaim[]
  seniorApproval: boolean
  overrideRationale?: string
}

export interface DecisionResult {
  recommendation: Decision
  decision: Decision
  reasons: string[]
  awaitingHumanApproval: boolean
}

const NON_OFFERING_STAGES: OpportunityStage[] = ["Strategy/Market Update", "Teaser/Preliminary Opportunity"]

export function decide(input: DecisionInput): DecisionResult {
  const reasons: string[] = []
  if (input.hardStops.length) {
    if (input.overrideRationale?.trim()) {
      reasons.push(`Hard stop overridden by reviewer: ${input.overrideRationale.trim()}`)
    } else {
      reasons.push(...input.hardStops.map((h) => `Hard stop: ${h}`))
      return { recommendation: "PASS", decision: "PASS", reasons, awaitingHumanApproval: false }
    }
  }
  const d = input.dimensions
  if (NON_OFFERING_STAGES.includes(input.stage)) reasons.push(`Stage "${input.stage}" is not a specific offering`)
  if (d.Completeness < 80) reasons.push(`Completeness ${d.Completeness} < 80`)
  if (d["Evidence Integrity"] < 70) reasons.push(`Evidence Integrity ${d["Evidence Integrity"]} < 70`)
  if (d["Economics Readiness"] < 70) reasons.push(`Economics Readiness ${d["Economics Readiness"]} < 70`)
  const unreviewed = input.claims.filter((c) => c.critical && !c.reviewed)
  if (unreviewed.length) reasons.push(`${unreviewed.length} critical claim(s) not reviewed`)
  const gradeEOnly = input.claims.filter((c) => c.critical && c.grade === "E")
  if (gradeEOnly.length) reasons.push(`${gradeEOnly.length} critical claim(s) rest on Grade E evidence`)

  const blockers = reasons.filter((r) => !r.startsWith("Hard stop overridden"))
  if (blockers.length) return { recommendation: "FOLLOW-UP", decision: "FOLLOW-UP", reasons, awaitingHumanApproval: false }
  if (!input.seniorApproval) {
    return {
      recommendation: "GO",
      decision: "FOLLOW-UP",
      reasons: [...reasons, "GO recommended — awaiting senior reviewer approval"],
      awaitingHumanApproval: true,
    }
  }
  return { recommendation: "GO", decision: "GO", reasons: [...reasons, "Senior reviewer approved GO"], awaitingHumanApproval: false }
}

export function seedDossier(): EvidenceDossier {
  const span = (n: number): SourceSpan => ({ artifactId: "ART-001", segmentId: `SEG-${n}`, startChar: n * 100, endChar: n * 100 + 60 })
  return {
    id: "DOS-7f3a",
    version: 1,
    stage: "Active Offering",
    approved: false,
    approvedBy: null,
    gaps: [
      { id: "GAP-1", priority: "P1", description: "Executed operating agreement not supplied" },
      { id: "GAP-2", priority: "P3", description: "Rent roll older than freshness window" },
    ],
    claims: [
      { id: "CLM-1", family: "Identity", text: "Sponsor is Harbor Ridge Partners LLC", span: span(1), reconciliation: "Exact Support", verification: "Document-Verified", grade: "A", critical: true, reviewed: true },
      { id: "CLM-2", family: "Financial", text: "Trailing-12 NOI of $4.2M", span: span(2), reconciliation: "Calculation Required", verification: "Sponsor-Corroborated", grade: "C", critical: true, reviewed: false },
      { id: "CLM-3", family: "Transaction", text: "$18M senior loan at 6.1% fixed", span: span(3), reconciliation: "Qualified Support", verification: "Document-Verified", grade: "A", critical: true, reviewed: true },
      { id: "CLM-4", family: "Performance", text: "94% occupancy as of Q2", span: span(4), reconciliation: "Conflicting", verification: "Claimed", grade: "D", critical: false, reviewed: false },
      { id: "CLM-5", family: "Risk Disclosure", text: "Pending zoning variance on parcel B", span: span(5), reconciliation: "Partial Support", verification: "Sponsor-Corroborated", grade: "C", critical: false, reviewed: true },
    ],
  }
}
