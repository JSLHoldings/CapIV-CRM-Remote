"use client"

import { useMemo, useState } from "react"
import { AlertTriangle, CheckCircle2 } from "lucide-react"
import { ModuleShell, Note, Panel } from "@/components/ci/shared"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  ARCHITECTURE,
  IP_PROTECTION,
  JURISDICTIONS,
  PILLARS,
  REVENUE_GUARDRAIL,
  USER_DASHBOARD,
} from "@/lib/capital-intelligence/blueprint-data"
import {
  DOCUMENT_RULES,
  applyMissingDocumentPenalties,
  calculateTriFactorScore,
  type RequiredDocument,
  type TriFactorPayload,
} from "@/lib/capital-intelligence/engine"
import { selectTriggerClass } from "@/components/ci/shared"

const tabClass = "data-[state=active]:bg-slate-800 data-[state=active]:text-white text-slate-400"

export default function BlueprintPage() {
  return (
    <ModuleShell
      title="Blueprint"
      description="Architecture, regulatory modules, Tri-Factor scoring and dashboard workflows from the October 2026 Capital Intelligence blueprint."
    >
      <Note>Internal reference for the Founder and authorized developers. Confidential.</Note>

      <Tabs defaultValue="regulation" className="space-y-6">
        <TabsList className="h-auto flex-wrap bg-slate-900">
          <TabsTrigger value="regulation" className={tabClass}>Regulation</TabsTrigger>
          <TabsTrigger value="architecture" className={tabClass}>Architecture</TabsTrigger>
          <TabsTrigger value="scoring" className={tabClass}>Scoring sandbox</TabsTrigger>
          <TabsTrigger value="workflow" className={tabClass}>Dashboard workflow</TabsTrigger>
        </TabsList>

        <TabsContent value="regulation" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            {JURISDICTIONS.map((j) => (
              <Panel key={j.region}>
                <p className="text-xs uppercase tracking-wider text-blue-300/80">{j.region}</p>
                <h2 className="mt-1 text-base font-semibold text-white">{j.rule}</h2>
                <p className="mt-2 text-sm text-slate-300">{j.detail}</p>
              </Panel>
            ))}
          </div>
          <Panel>
            <h2 className="text-sm font-semibold text-white">Revenue and registration protection</h2>
            <p className="mt-2 text-sm text-slate-300">{REVENUE_GUARDRAIL}</p>
          </Panel>
        </TabsContent>

        <TabsContent value="architecture" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            {ARCHITECTURE.map((a) => (
              <Panel key={a.title}>
                <h2 className="text-base font-semibold text-white">{a.title}</h2>
                <p className="mt-2 text-sm text-slate-300">{a.detail}</p>
              </Panel>
            ))}
          </div>
          <Panel>
            <h2 className="text-sm font-semibold text-white">Non-reverse-engineering strategy</h2>
            <ul className="mt-3 space-y-3">
              {IP_PROTECTION.map((p) => (
                <li key={p.title} className="text-sm">
                  <p className="font-medium text-slate-100">{p.title}</p>
                  <p className="text-slate-400">{p.detail}</p>
                </li>
              ))}
            </ul>
          </Panel>
        </TabsContent>

        <TabsContent value="scoring" className="space-y-4">
          <ScoringSandbox />
        </TabsContent>

        <TabsContent value="workflow" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {USER_DASHBOARD.components.map((c) => (
              <Panel key={c.title}>
                <h2 className="text-base font-semibold text-white">{c.title}</h2>
                <p className="mt-1 text-sm text-slate-300">{c.detail}</p>
              </Panel>
            ))}
          </div>
          <Panel className="overflow-x-auto">
            <h2 className="text-sm font-semibold text-white">End-user workflow sequence</h2>
            <table className="mt-3 w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2 pr-4 font-medium">Step</th>
                  <th className="py-2 pr-4 font-medium">Action</th>
                  <th className="py-2 font-medium">Supabase / backend event</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {USER_DASHBOARD.steps.map((s) => (
                  <tr key={s.step}>
                    <td className="py-3 pr-4 font-medium text-white">{s.step}</td>
                    <td className="py-3 pr-4">{s.action}</td>
                    <td className="py-3">{s.event}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </TabsContent>
      </Tabs>
    </ModuleShell>
  )
}

const DEFAULTS: TriFactorPayload = {
  financials: { proformaStressFactor: 0.8, dscr: 1.5, valuationVariance: 0.1, collateralRatio: 0.9 },
  sponsor: { criminalFraudConviction: false, pepSanctionFlags: false, verifiedTvpi: 1, },
  governance: { vetoRights: true, foreignRatio: 0.399, auditedByTier1: true, cadence: "quarterly" },
  jurisdiction: "PH",
}

function NumberField({
  label,
  value,
  onChange,
  step = 0.1,
}: {
  label: string
  value: number
  onChange: (n: number) => void
  step?: number
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-slate-400">{label}</Label>
      <Input
        type="number"
        step={step}
        value={Number.isFinite(value) ? value : ""}
        onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))}
        className="border-slate-700 bg-slate-900 text-slate-100"
      />
    </div>
  )
}

function ToggleField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 px-3 py-2">
      <Label className="text-sm text-slate-200">{label}</Label>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </div>
  )
}

function ScoringSandbox() {
  const [payload, setPayload] = useState<TriFactorPayload>(DEFAULTS)
  const [missing, setMissing] = useState<RequiredDocument[]>([])

  const result = useMemo(() => applyMissingDocumentPenalties(calculateTriFactorScore(payload), missing), [payload, missing])
  const max = { A: 400, B: 300, C: 300 }
  const values = { A: result.pillarA, B: result.pillarB, C: result.pillarC }

  const setFin = (key: keyof TriFactorPayload["financials"], v: number) =>
    setPayload((p) => ({ ...p, financials: { ...p.financials, [key]: v } }))
  const setSponsor = <K extends keyof TriFactorPayload["sponsor"]>(key: K, v: TriFactorPayload["sponsor"][K]) =>
    setPayload((p) => ({ ...p, sponsor: { ...p.sponsor, [key]: v } }))
  const setGov = <K extends keyof TriFactorPayload["governance"]>(key: K, v: TriFactorPayload["governance"][K]) =>
    setPayload((p) => ({ ...p, governance: { ...p.governance, [key]: v } }))

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <Note>
          Sandbox only. Nothing is saved. Pillar scores are capped at their maximums (400 / 300 / 300), and the 40/30/30
          weighting is the protected trade secret described in the blueprint.
        </Note>

        <Panel className="space-y-3">
          <h2 className="text-sm font-semibold text-white">Pillar A: asset quality</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <NumberField label="Pro forma stress factor (0-1)" value={payload.financials.proformaStressFactor} onChange={(v) => setFin("proformaStressFactor", v)} />
            <NumberField label="DSCR (capped at 2.0)" value={payload.financials.dscr} onChange={(v) => setFin("dscr", v)} />
            <NumberField label="Valuation variance (0-1)" value={payload.financials.valuationVariance} onChange={(v) => setFin("valuationVariance", v)} step={0.05} />
            <NumberField label="Collateral ratio (0-1)" value={payload.financials.collateralRatio} onChange={(v) => setFin("collateralRatio", v)} />
          </div>
        </Panel>

        <Panel className="space-y-3">
          <h2 className="text-sm font-semibold text-white">Pillar B: sponsor integrity</h2>
          <NumberField label="Verified TVPI" value={payload.sponsor.verifiedTvpi} onChange={(v) => setSponsor("verifiedTvpi", v)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <ToggleField label="Criminal fraud conviction" checked={payload.sponsor.criminalFraudConviction} onChange={(v) => setSponsor("criminalFraudConviction", v)} />
            <ToggleField label="PEP / sanction flags" checked={payload.sponsor.pepSanctionFlags} onChange={(v) => setSponsor("pepSanctionFlags", v)} />
          </div>
        </Panel>

        <Panel className="space-y-3">
          <h2 className="text-sm font-semibold text-white">Pillar C: governance and boundaries</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-400">Jurisdiction</Label>
              <Select value={payload.jurisdiction} onValueChange={(v) => setPayload((p) => ({ ...p, jurisdiction: v }))}>
                <SelectTrigger className={selectTriggerClass} aria-label="Jurisdiction">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PH">Philippines</SelectItem>
                  <SelectItem value="US">United States</SelectItem>
                  <SelectItem value="CA">Canada</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <NumberField label="Foreign equity ratio (0.40 = 40%)" value={payload.governance.foreignRatio} onChange={(v) => setGov("foreignRatio", v)} step={0.001} />
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-400">Reporting cadence</Label>
              <Select value={payload.governance.cadence} onValueChange={(v) => setGov("cadence", v as "quarterly" | "other")}>
                <SelectTrigger className={selectTriggerClass} aria-label="Reporting cadence">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <ToggleField label="Investor veto rights" checked={payload.governance.vetoRights} onChange={(v) => setGov("vetoRights", v)} />
            <ToggleField label="Audited by Tier 1" checked={payload.governance.auditedByTier1} onChange={(v) => setGov("auditedByTier1", v)} />
          </div>
        </Panel>

        <Panel className="space-y-3">
          <h2 className="text-sm font-semibold text-white">Data room documents</h2>
          <p className="text-xs text-slate-400">Switch off a document to treat it as missing and apply its penalty.</p>
          <ul className="space-y-2">
            {DOCUMENT_RULES.map((d) => (
              <li key={d.key} className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 px-3 py-2">
                <div>
                  <p className="text-sm text-slate-100">{d.label}</p>
                  <p className="text-xs text-slate-400">
                    {d.rule} Missing: -{d.penalty} on Pillar {d.pillar}.
                  </p>
                </div>
                <Switch
                  checked={!missing.includes(d.key)}
                  onCheckedChange={(present) =>
                    setMissing((m) => (present ? m.filter((k) => k !== d.key) : [...m, d.key]))
                  }
                  aria-label={`${d.label} provided`}
                />
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <aside className="lg:sticky lg:top-6 lg:self-start" aria-live="polite">
        <Panel className="space-y-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-500">Tri-Factor score</p>
            <p className="text-5xl font-semibold text-white">
              {result.total}
              <span className="text-lg text-slate-500"> / 1000</span>
            </p>
          </div>

          {result.boundary.pass ? (
            <p className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
              <CheckCircle2 className="size-4 shrink-0" aria-hidden /> Statutory boundary check passed
            </p>
          ) : (
            <p className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> BLOCKED: {result.boundary.reason}
            </p>
          )}
          {result.sponsorOverride && (
            <p className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> Sponsor integrity override: Pillar B set to 0
            </p>
          )}

          <ul className="space-y-3">
            {PILLARS.map((p) => {
              const id = p.id as "A" | "B" | "C"
              const pct = Math.round((values[id] / max[id]) * 100)
              return (
                <li key={p.id}>
                  <div className="flex justify-between text-xs text-slate-300">
                    <span>
                      {p.id}. {p.name}
                    </span>
                    <span>
                      {Math.round(values[id])} / {p.max}
                    </span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-slate-800" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${p.name} score`}>
                    <div className="h-2 rounded-full bg-blue-400" style={{ width: `${pct}%` }} />
                  </div>
                </li>
              )
            })}
          </ul>
        </Panel>
      </aside>
    </div>
  )
}
