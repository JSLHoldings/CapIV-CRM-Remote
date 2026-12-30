import { checkForeignEquityBoundary, type BoundaryResult } from "./engine.ts"

export type Region = "US" | "CA" | "PH"

export const REGIONS: { value: Region; label: string }[] = [
  { value: "US", label: "United States" },
  { value: "CA", label: "Canada" },
  { value: "PH", label: "Philippines" },
]

export interface Mandate {
  ticketMin: number
  ticketMax: number
  minYield: number
  regions: Region[]
}

export const DEFAULT_MANDATE: Mandate = { ticketMin: 5, ticketMax: 25, minYield: 8, regions: ["US", "CA"] }

export interface Opportunity {
  id: string
  codename: string
  sector: string
  region: Region
  ticket: number
  yieldPct: number
  governanceScore: number
  foreignRatio: number
}

// Anonymized sample pool. Real data would come from the pgvector similarity RPC described in the workflow document.
export const OPPORTUNITIES: Opportunity[] = [
  { id: "o1", codename: "Falcon-14", sector: "Industrial logistics", region: "US", ticket: 18, yieldPct: 9.5, governanceScore: 880, foreignRatio: 0 },
  { id: "o2", codename: "Maple-07", sector: "Multifamily", region: "CA", ticket: 12, yieldPct: 7.2, governanceScore: 810, foreignRatio: 0 },
  { id: "o3", codename: "Harbor-22", sector: "Data infrastructure", region: "US", ticket: 40, yieldPct: 11, governanceScore: 740, foreignRatio: 0 },
  { id: "o4", codename: "Pearl-03", sector: "Mixed-use development", region: "PH", ticket: 15, yieldPct: 12.5, governanceScore: 790, foreignRatio: 0.35 },
  { id: "o5", codename: "Pearl-09", sector: "Hospitality", region: "PH", ticket: 22, yieldPct: 13, governanceScore: 700, foreignRatio: 0.401 },
  { id: "o6", codename: "Cedar-11", sector: "Senior housing", region: "CA", ticket: 8, yieldPct: 8.8, governanceScore: 920, foreignRatio: 0 },
  { id: "o7", codename: "Summit-31", sector: "Energy transition", region: "US", ticket: 60, yieldPct: 10.2, governanceScore: 650, foreignRatio: 0 },
  { id: "o8", codename: "Delta-05", sector: "Self storage", region: "US", ticket: 6, yieldPct: 6.1, governanceScore: 860, foreignRatio: 0 },
]

export interface MatchResult {
  opportunity: Opportunity
  similarity: number
  governanceWeight: number
  governanceFactor: number
  score: number
  boundary: BoundaryResult
  outOfMandate: boolean
}

const clamp01 = (n: number) => Math.min(Math.max(n, 0), 1)

export function ticketFit(m: Mandate, ticket: number): number {
  if (ticket >= m.ticketMin && ticket <= m.ticketMax) return 1
  const gap = ticket < m.ticketMin ? m.ticketMin - ticket : ticket - m.ticketMax
  const span = Math.max(m.ticketMax, 1)
  return clamp01(1 - gap / span)
}

export function yieldFit(m: Mandate, yieldPct: number): number {
  if (yieldPct >= m.minYield) return 1
  return clamp01(1 - (m.minYield - yieldPct) / Math.max(m.minYield, 1))
}

export function mandateVector(m: Mandate): number[] {
  const flags = REGIONS.map((r) => (m.regions.includes(r.value) ? 1 : 0))
  return [m.ticketMin / 100, m.ticketMax / 100, m.minYield / 20, ...flags].map((n) => Number(n.toFixed(3)))
}

export function scoreMatch(m: Mandate, o: Opportunity): MatchResult {
  const similarity = 0.5 * ticketFit(m, o.ticket) + 0.5 * yieldFit(m, o.yieldPct)
  const governanceWeight = clamp01(o.governanceScore / 1000)
  // Blueprint Prompt 2 and the QA checklist: squaring the governance weight penalizes non-compliant matches harder.
  const governanceFactor = governanceWeight ** 2
  const boundary = checkForeignEquityBoundary(o.region, o.foreignRatio)
  const outOfMandate = !m.regions.includes(o.region)
  const score = boundary.pass && !outOfMandate ? similarity * governanceFactor : 0
  return { opportunity: o, similarity, governanceWeight, governanceFactor, score, boundary, outOfMandate }
}

export function rankMatches(m: Mandate, pool: Opportunity[] = OPPORTUNITIES): MatchResult[] {
  return pool.map((o) => scoreMatch(m, o)).sort((a, b) => b.score - a.score)
}

export type VerificationState = "Not started" | "In review" | "Cleared"

export const VERIFICATION_FLOW: VerificationState[] = ["Not started", "In review", "Cleared"]

export function nextVerificationState(state: VerificationState): VerificationState {
  const i = VERIFICATION_FLOW.indexOf(state)
  return VERIFICATION_FLOW[Math.min(i + 1, VERIFICATION_FLOW.length - 1)]
}

export const PROCESSING_STAGES = ["Encrypting and storing files", "Enclave parsing and OCR", "Entity graph and scoring"] as const
