export const PH_FOREIGN_EQUITY_CEILING = 0.4

export interface TriFactorPayload {
  financials: {
    proformaStressFactor: number
    dscr: number
    valuationVariance: number
    collateralRatio: number
  }
  sponsor: {
    criminalFraudConviction: boolean
    pepSanctionFlags: boolean
    verifiedTvpi: number
  }
  governance: {
    vetoRights: boolean
    foreignRatio: number
    auditedByTier1: boolean
    cadence: "quarterly" | "other"
  }
  jurisdiction: string
}

export interface TriFactorResult {
  pillarA: number
  pillarB: number
  pillarC: number
  total: number
  sponsorOverride: boolean
  boundary: BoundaryResult
}

export interface BoundaryResult {
  pass: boolean
  reason: string | null
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

export function checkForeignEquityBoundary(jurisdiction: string, foreignRatio: number): BoundaryResult {
  if (jurisdiction === "PH" && foreignRatio > PH_FOREIGN_EQUITY_CEILING) {
    return { pass: false, reason: "Foreign equity exceeds the 40% Philippine ceiling (Anti-Dummy Law)." }
  }
  return { pass: true, reason: null }
}

export function calculateTriFactorScore(payload: TriFactorPayload): TriFactorResult {
  const { financials, sponsor, governance, jurisdiction } = payload

  const underwritingStress = clamp(financials.proformaStressFactor, 0, 1) * 140
  const cashFlowQuality = (clamp(financials.dscr, 0, 2) / 2) * 120
  const valuationAlignment = (1 - clamp(Math.abs(financials.valuationVariance), 0, 1)) * 80
  const collateralBacking = clamp(financials.collateralRatio, 0, 1) * 60
  const pillarA = clamp(underwritingStress + cashFlowQuality + valuationAlignment + collateralBacking, 0, 400)

  const sponsorOverride = sponsor.criminalFraudConviction || sponsor.pepSanctionFlags
  const pillarB = sponsorOverride ? 0 : clamp(sponsor.verifiedTvpi * 120 + 105 + 75, 0, 300)

  const boundary = checkForeignEquityBoundary(jurisdiction, governance.foreignRatio)
  const investorRights = governance.vetoRights ? 105 : 30
  const statutoryCheck = boundary.pass ? 90 : 0
  const controls = governance.auditedByTier1 ? 60 : 15
  const reporting = governance.cadence === "quarterly" ? 45 : 10
  const pillarC = clamp(investorRights + statutoryCheck + controls + reporting, 0, 300)

  return {
    pillarA,
    pillarB,
    pillarC,
    total: Math.trunc(pillarA + pillarB + pillarC),
    sponsorOverride,
    boundary,
  }
}

export type RequiredDocument = "capTable" | "audit" | "titleDeed" | "lpa"

export const DOCUMENT_RULES: {
  key: RequiredDocument
  label: string
  rule: string
  pillar: "A" | "C"
  penalty: number
}[] = [
  {
    key: "capTable",
    label: "Certified Cap Table / Share Ledger",
    rule: "Traces 100% of equity ownership paths to specific verified entity nodes.",
    pillar: "C",
    penalty: 75,
  },
  {
    key: "audit",
    label: "Independent External Audit",
    rule: "Must contain an un-qualified opinion stamped by an accredited CPA entity.",
    pillar: "A",
    penalty: 60,
  },
  {
    key: "titleDeed",
    label: "Clean Title Deed / Lien Search",
    rule: "Scans for keyword triggers: encumbrance, lien, mortgage, dispute.",
    pillar: "A",
    penalty: 60,
  },
  {
    key: "lpa",
    label: "LPA / Operating Agreement",
    rule: "Verifies existence of GP clawback and structural investor voting rights.",
    pillar: "C",
    penalty: 50,
  },
]

export function applyMissingDocumentPenalties(result: TriFactorResult, missing: RequiredDocument[]): TriFactorResult {
  let pillarA = result.pillarA
  let pillarC = result.pillarC
  for (const rule of DOCUMENT_RULES) {
    if (!missing.includes(rule.key)) continue
    if (rule.pillar === "A") pillarA -= rule.penalty
    else pillarC -= rule.penalty
  }
  pillarA = Math.max(pillarA, 0)
  pillarC = Math.max(pillarC, 0)
  return { ...result, pillarA, pillarC, total: Math.trunc(pillarA + result.pillarB + pillarC) }
}
