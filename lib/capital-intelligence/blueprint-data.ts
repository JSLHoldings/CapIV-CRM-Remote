export const IP_PROTECTION = [
  {
    title: "API-only cloud gateways",
    detail:
      "Scoring engine and vector matching stay in the private cloud. White-label clients send parameter payloads through micro-frontends or signed API keys and receive computed scores only.",
  },
  {
    title: "Compiled binary bundling",
    detail:
      "Single-tenant enterprise deployments are never shipped as plain JavaScript. Builds are packed as binaries, with critical evaluation loops in Rust served as closed WebAssembly.",
  },
  {
    title: "Control-flow flattening",
    detail: "Automated obfuscation pipelines strip readability and encrypt core string vectors before any licensed delivery.",
  },
]

export const JURISDICTIONS = [
  {
    region: "United States",
    rule: "SEC Rule 506(c), Regulation D",
    detail: "Matching gates stay locked until third-party investor accreditation is authenticated. Unverified capital inflows are banned.",
  },
  {
    region: "Canada (inbound)",
    rule: "National Instrument 45-106",
    detail: "Provincial compliance across OSC, BCSC and others, tracking institutional minimum net worth metrics.",
  },
  {
    region: "Philippines (bridge)",
    rule: "Anti-Dummy Law, 40% foreign equity ceiling",
    detail: "Restricted assets such as real estate and utilities are capped at 40% foreign ownership. Structures that use CREATE MORE Act incentives are prioritized.",
  },
]

export const REVENUE_GUARDRAIL =
  "The software does not use success-based or transaction-percentage fees, to stay clear of broker-dealer and exempt market dealer rules. Revenue comes from annual white-label licences, seat tiers and compute-based diligence parsing."

export const ARCHITECTURE = [
  {
    title: "Relational entity graph",
    detail: "Neo4j or AWS Neptune. Tracks corporate relationships, ultimate beneficial owners, shell entities and transaction history.",
  },
  {
    title: "Vector similarity layer",
    detail: "Supabase with pgvector. 1536-dimension OpenAI embeddings store anonymized investor mandates beside structured asset compliance arrays.",
  },
  {
    title: "Event-driven microservices",
    detail: "An isolated suite behind an internal secure API gateway that plugs into the existing front end and core data architecture.",
  },
]

export const PILLARS = [
  { id: "A", name: "Asset / Opportunity Quality", max: 400 },
  { id: "B", name: "Sponsor Integrity", max: 300 },
  { id: "C", name: "Governance and Boundaries", max: 300 },
]

export const IP_LEGALITY = [
  {
    title: "Human-in-the-loop moat",
    detail:
      "The trade secret is the 40/30/30 weighting architecture, structural formulas and cross-border statutory boundaries from proprietary consulting models. AI was used only as a translation accelerator.",
  },
  {
    title: "Corporate IP assignment",
    detail:
      "The Founder and CTO must sign formal IP Assignment agreements transferring all code, repository contents, database ontologies and documentation to the parent entity.",
  },
]

export type ProtocolStatus = "Not started" | "In progress" | "Done"
export const PROTOCOL_STATUSES: ProtocolStatus[] = ["Not started", "In progress", "Done"]

export const QA_ITEMS = [
  {
    id: "qa1",
    title: "Deterministic boundary logic tests",
    detail: "Boundary value analysis on the 40% Philippine foreign equity threshold at 39.9%, 40.0% and 40.1%. Blocks must be instantaneous.",
    status: "In progress" as ProtocolStatus,
    note: "Automated in tests/readiness.test.ts",
  },
  {
    id: "qa2",
    title: "Algorithmic drift and vector regression",
    detail: "Compare each deployment against standard mock deal room profiles so Tri-Factor scores do not fluctuate unexpectedly.",
    status: "Not started" as ProtocolStatus,
    note: "",
  },
  {
    id: "qa3",
    title: "Supabase RLS auditing",
    detail: "Continuous integration scripts that prove multi-tenant isolation layers cannot be bypassed.",
    status: "Not started" as ProtocolStatus,
    note: "",
  },
]

export const QA_SYNC_ITEMS = [
  {
    id: "qs1",
    title: "Data separation",
    detail: "Confirm every Supabase query explicitly specifies RLS policies linked to the client JWT context keys.",
    status: "Not started" as ProtocolStatus,
    note: "",
  },
  {
    id: "qs2",
    title: "Algorithmic consistency",
    detail: "Verify the scoring scripts output uniform results when processing static synthetic datasets.",
    status: "In progress" as ProtocolStatus,
    note: "Fixed mock deal is asserted in tests/readiness.test.ts",
  },
  {
    id: "qs3",
    title: "Boundary penalization",
    detail: "Verify the cosine match calculation squares the governance sub-score to minimize non-compliant matches.",
    status: "Done" as ProtocolStatus,
    note: "Applied in lib/capital-intelligence/workspace.ts and asserted in tests/readiness.test.ts",
  },
]

export const SECURITY_CONTROLS = [
  {
    id: "sc1",
    area: "Multi-tenant isolation",
    control: "Enforce Supabase Row-Level Security linked to tenant_id JWT claims on every query.",
    status: "Not started" as ProtocolStatus,
  },
  {
    id: "sc2",
    area: "Data-at-rest encryption",
    control: "pgcrypto or TDE for financial models, entity graphs and documents. AES-256 on storage buckets. Encrypt Tax IDs and beneficial owner names before commit.",
    status: "Not started" as ProtocolStatus,
  },
  {
    id: "sc3",
    area: "API gateway safeguards",
    control: "Mutual TLS, strict request-rate limits and programmatic token scopes.",
    status: "Not started" as ProtocolStatus,
  },
  {
    id: "sc4",
    area: "Secure enclave processing",
    control: "Run OCR document extraction inside AWS Nitro Enclaves to prevent memory leaks.",
    status: "Not started" as ProtocolStatus,
  },
]

export const USER_DASHBOARD = {
  components: [
    { title: "Secure gate intake", detail: "Upload structured corporate files and unstructured data room documents." },
    { title: "Mandate matrix configurator", detail: "Target ticket sizes, dynamic yield limits and geographic boundary rules (USA, Canada, Philippines)." },
    { title: "Anonymized match workspace", detail: "Filterable view of top bilateral match compatibility vectors computed through pgvector." },
    { title: "My verification status", detail: "Live tracking of accreditation validations and international background check clears." },
  ],
  steps: [
    { step: "1. Registration", action: "Member updates mandate criteria", event: "Inserts a record in tenant_investor_mandates and generates the vector array." },
    { step: "2. Submission", action: "Uploads diligence documents", event: "Saves encrypted files to the S3 bucket and invokes /api/v1/intelligence/ingest." },
    { step: "3. Processing", action: "Asynchronous waiting state", event: "Document enclave parses files and the system updates the processing state flag." },
    { step: "4. Alignment", action: "Reviews matching dashboard", event: "Runs pgvector rpc similarity checks multiplied by the governance weight." },
  ],
}
