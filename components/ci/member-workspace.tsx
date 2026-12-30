"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { CheckCircle2, Circle, Loader2, ShieldAlert, Upload } from "lucide-react"
import { Note, Panel, StatusBadge, selectTriggerClass } from "@/components/ci/shared"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Checkbox } from "@/components/ui/checkbox"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DOCUMENT_RULES, type RequiredDocument } from "@/lib/capital-intelligence/engine"
import {
  DEFAULT_MANDATE,
  PROCESSING_STAGES,
  REGIONS,
  mandateVector,
  nextVerificationState,
  rankMatches,
  type Mandate,
  type Region,
  type VerificationState,
} from "@/lib/capital-intelligence/workspace"

type Phase = "registration" | "submission" | "processing" | "alignment"

const PHASES: { id: Phase; step: string; label: string }[] = [
  { id: "registration", step: "1", label: "Registration" },
  { id: "submission", step: "2", label: "Submission" },
  { id: "processing", step: "3", label: "Processing" },
  { id: "alignment", step: "4", label: "Alignment" },
]

const tabClass = "data-[state=active]:bg-slate-800 data-[state=active]:text-white text-slate-400"

export function MemberWorkspace() {
  const [tab, setTab] = useState("mandate")
  const [mandate, setMandate] = useState<Mandate>(DEFAULT_MANDATE)
  const [savedMandate, setSavedMandate] = useState<Mandate | null>(null)
  const [files, setFiles] = useState<Partial<Record<RequiredDocument, string>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [stage, setStage] = useState(0)
  const [verification, setVerification] = useState<Record<string, VerificationState>>({
    Accreditation: "Cleared",
    "Identity (KYC)": "In review",
    "International background check": "Not started",
  })

  const processing = submitted && stage < PROCESSING_STAGES.length
  const aligned = submitted && stage >= PROCESSING_STAGES.length

  useEffect(() => {
    if (!processing) return
    const timer = setTimeout(() => setStage((s) => s + 1), 1400)
    return () => clearTimeout(timer)
  }, [processing, stage])

  const phase: Phase = aligned ? "alignment" : processing ? "processing" : savedMandate ? "submission" : "registration"
  const phaseIndex = PHASES.findIndex((p) => p.id === phase)

  const reset = () => {
    setSubmitted(false)
    setStage(0)
    setFiles({})
  }

  return (
    <div className="space-y-6">
      <Note>
        Interactive prototype of the member dashboard in the Dashboard Workflow Designs document. State lives in this
        browser session only. Files are not uploaded and no pgvector or enclave service is called.
      </Note>

      <ol className="grid gap-2 sm:grid-cols-4" aria-label="Workflow progress">
        {PHASES.map((p, i) => {
          const done = i < phaseIndex || (p.id === "alignment" && aligned)
          const active = i === phaseIndex
          return (
            <li
              key={p.id}
              aria-current={active ? "step" : undefined}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                active ? "border-blue-500/50 bg-blue-500/10 text-white" : "border-slate-800 text-slate-400"
              }`}
            >
              {done ? (
                <CheckCircle2 className="size-4 text-emerald-400" aria-hidden />
              ) : active && processing ? (
                <Loader2 className="size-4 animate-spin text-blue-300" aria-hidden />
              ) : (
                <Circle className="size-4" aria-hidden />
              )}
              <span>
                {p.step}. {p.label}
              </span>
            </li>
          )
        })}
      </ol>

      <Tabs value={tab} onValueChange={setTab} className="space-y-6">
        <TabsList className="h-auto flex-wrap bg-slate-900">
          <TabsTrigger value="mandate" className={tabClass}>Mandate matrix</TabsTrigger>
          <TabsTrigger value="intake" className={tabClass}>Secure gate intake</TabsTrigger>
          <TabsTrigger value="matches" className={tabClass}>Match workspace</TabsTrigger>
          <TabsTrigger value="verification" className={tabClass}>Verification status</TabsTrigger>
        </TabsList>

        <TabsContent value="mandate">
          <MandateConfigurator
            mandate={mandate}
            setMandate={setMandate}
            saved={savedMandate}
            onSave={() => {
              setSavedMandate(mandate)
              if (aligned) reset()
            }}
          />
        </TabsContent>

        <TabsContent value="intake">
          <IntakeModule
            enabled={Boolean(savedMandate)}
            files={files}
            setFiles={setFiles}
            submitted={submitted}
            stage={stage}
            onSubmit={() => {
              setStage(0)
              setSubmitted(true)
            }}
            onReset={reset}
            goToMandate={() => setTab("mandate")}
            goToMatches={() => setTab("matches")}
          />
        </TabsContent>

        <TabsContent value="matches">
          <MatchWorkspace mandate={savedMandate ?? mandate} unlocked={aligned} goToIntake={() => setTab("intake")} />
        </TabsContent>

        <TabsContent value="verification">
          <VerificationPanel
            verification={verification}
            advance={(key) => setVerification((v) => ({ ...v, [key]: nextVerificationState(v[key]) }))}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function MandateConfigurator({
  mandate,
  setMandate,
  saved,
  onSave,
}: {
  mandate: Mandate
  setMandate: (m: Mandate) => void
  saved: Mandate | null
  onSave: () => void
}) {
  const dirty = JSON.stringify(saved) !== JSON.stringify(mandate)
  const setTicket = ([min, max]: number[]) => setMandate({ ...mandate, ticketMin: min, ticketMax: max })
  const toggleRegion = (region: Region, on: boolean) =>
    setMandate({ ...mandate, regions: on ? [...mandate.regions, region] : mandate.regions.filter((r) => r !== region) })

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <Panel className="space-y-6">
        <div>
          <div className="flex items-baseline justify-between">
            <Label className="text-sm text-slate-200">Target ticket size</Label>
            <span className="text-sm text-slate-300">
              ${mandate.ticketMin}M to ${mandate.ticketMax}M
            </span>
          </div>
          <Slider
            className="mt-3"
            min={1}
            max={100}
            step={1}
            value={[mandate.ticketMin, mandate.ticketMax]}
            onValueChange={setTicket}
            aria-label="Target ticket size range"
          />
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <Label className="text-sm text-slate-200">Minimum yield</Label>
            <span className="text-sm text-slate-300">{mandate.minYield.toFixed(1)}%</span>
          </div>
          <Slider
            className="mt-3"
            min={0}
            max={20}
            step={0.5}
            value={[mandate.minYield]}
            onValueChange={([v]) => setMandate({ ...mandate, minYield: v })}
            aria-label="Minimum yield"
          />
        </div>

        <fieldset>
          <legend className="text-sm text-slate-200">Geographic boundary rules</legend>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {REGIONS.map((r) => (
              <label key={r.value} className="flex items-center gap-2 rounded-lg border border-slate-800 px-3 py-2 text-sm text-slate-200">
                <Checkbox
                  checked={mandate.regions.includes(r.value)}
                  onCheckedChange={(v) => toggleRegion(r.value, v === true)}
                />
                {r.label}
              </label>
            ))}
          </div>
          {mandate.regions.length === 0 && <p className="mt-2 text-xs text-amber-300">Select at least one region to save.</p>}
        </fieldset>

        <Button onClick={onSave} disabled={!dirty || mandate.regions.length === 0}>
          {saved ? "Update mandate" : "Save mandate"}
        </Button>
      </Panel>

      <Panel className="space-y-3 lg:self-start" aria-live="polite">
        <p className="text-xs uppercase tracking-wider text-slate-500">Generated mandate vector</p>
        {saved ? (
          <>
            <p className="break-all font-mono text-xs text-blue-200">[{mandateVector(saved).join(", ")}]</p>
            <p className="text-xs text-slate-400">
              Order: ticket min, ticket max, yield, US, CA, PH. Saving mirrors the insert into tenant_investor_mandates.
            </p>
          </>
        ) : (
          <p className="text-sm text-slate-400">Save your mandate to generate its vector and unlock intake.</p>
        )}
      </Panel>
    </div>
  )
}

function IntakeModule({
  enabled,
  files,
  setFiles,
  submitted,
  stage,
  onSubmit,
  onReset,
  goToMandate,
  goToMatches,
}: {
  enabled: boolean
  files: Partial<Record<RequiredDocument, string>>
  setFiles: (f: Partial<Record<RequiredDocument, string>>) => void
  submitted: boolean
  stage: number
  onSubmit: () => void
  onReset: () => void
  goToMandate: () => void
  goToMatches: () => void
}) {
  const inputs = useRef<Partial<Record<RequiredDocument, HTMLInputElement | null>>>({})
  const missing = DOCUMENT_RULES.filter((d) => !files[d.key])
  const done = stage >= PROCESSING_STAGES.length

  if (!enabled) {
    return (
      <Panel className="space-y-3">
        <p className="text-sm text-slate-300">Save your mandate first. Registration is step 1 of the workflow.</p>
        <Button variant="outline" onClick={goToMandate}>Go to mandate matrix</Button>
      </Panel>
    )
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <Panel className="space-y-3">
        <h2 className="text-sm font-semibold text-white">Data room documents</h2>
        <ul className="space-y-2">
          {DOCUMENT_RULES.map((d) => (
            <li key={d.key} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 px-3 py-2">
              <div className="min-w-0">
                <p className="text-sm text-slate-100">{d.label}</p>
                <p className="truncate text-xs text-slate-400">{files[d.key] ?? d.rule}</p>
              </div>
              <Input
                ref={(el) => {
                  inputs.current[d.key] = el
                }}
                type="file"
                className="sr-only"
                tabIndex={-1}
                aria-label={`Choose file for ${d.label}`}
                disabled={submitted}
                onChange={(e) => {
                  const name = e.target.files?.[0]?.name
                  setFiles({ ...files, [d.key]: name })
                }}
              />
              <Button size="sm" variant="outline" disabled={submitted} onClick={() => inputs.current[d.key]?.click()}>
                <Upload className="size-3.5" aria-hidden /> {files[d.key] ? "Replace" : "Choose file"}
              </Button>
            </li>
          ))}
        </ul>
        {!submitted && missing.length > 0 && (
          <p className="text-xs text-amber-300">
            Missing documents lower the Tri-Factor score: {missing.map((m) => `${m.label} (-${m.penalty})`).join(", ")}.
          </p>
        )}
        <div className="flex gap-2">
          <Button onClick={onSubmit} disabled={submitted}>Submit for processing</Button>
          {submitted && (
            <Button variant="outline" onClick={onReset}>Start over</Button>
          )}
        </div>
      </Panel>

      <Panel className="space-y-3 lg:self-start" aria-live="polite">
        <p className="text-xs uppercase tracking-wider text-slate-500">Document enclave</p>
        {!submitted ? (
          <p className="text-sm text-slate-400">Waiting for submission.</p>
        ) : (
          <ul className="space-y-2">
            {PROCESSING_STAGES.map((label, i) => (
              <li key={label} className="flex items-center gap-2 text-sm text-slate-200">
                {i < stage ? (
                  <CheckCircle2 className="size-4 text-emerald-400" aria-hidden />
                ) : i === stage ? (
                  <Loader2 className="size-4 animate-spin text-blue-300" aria-hidden />
                ) : (
                  <Circle className="size-4 text-slate-600" aria-hidden />
                )}
                {label}
              </li>
            ))}
          </ul>
        )}
        {done && (
          <Button size="sm" onClick={goToMatches}>View alignment</Button>
        )}
      </Panel>
    </div>
  )
}

function MatchWorkspace({ mandate, unlocked, goToIntake }: { mandate: Mandate; unlocked: boolean; goToIntake: () => void }) {
  const [region, setRegion] = useState<"all" | Region>("all")
  const [minScore, setMinScore] = useState(0)

  const results = useMemo(
    () =>
      rankMatches(mandate).filter(
        (r) => (region === "all" || r.opportunity.region === region) && Math.round(r.score * 100) >= minScore,
      ),
    [mandate, region, minScore],
  )

  if (!unlocked) {
    return (
      <Panel className="space-y-3">
        <p className="text-sm text-slate-300">
          Matching unlocks after your documents finish processing (step 4, Alignment).
        </p>
        <Button variant="outline" onClick={goToIntake}>Go to intake</Button>
      </Panel>
    )
  }

  return (
    <div className="space-y-4">
      <Panel className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs text-slate-400">Region</Label>
          <Select value={region} onValueChange={(v) => setRegion(v as "all" | Region)}>
            <SelectTrigger className={selectTriggerClass} aria-label="Filter by region">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All regions</SelectItem>
              {REGIONS.map((r) => (
                <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <div className="flex justify-between">
            <Label className="text-xs text-slate-400">Minimum match score</Label>
            <span className="text-xs text-slate-300">{minScore}%</span>
          </div>
          <Slider min={0} max={100} step={5} value={[minScore]} onValueChange={([v]) => setMinScore(v)} aria-label="Minimum match score" />
        </div>
      </Panel>

      {results.length === 0 ? (
        <Panel>
          <p className="text-sm text-slate-400">No opportunities match these filters.</p>
        </Panel>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {results.map((r) => {
            const pct = Math.round(r.score * 100)
            const blocked = !r.boundary.pass
            return (
              <li key={r.opportunity.id}>
                <Panel className={`space-y-3 ${r.outOfMandate || blocked ? "opacity-70" : ""}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-white">{r.opportunity.codename}</h3>
                      <p className="text-xs text-slate-400">
                        {r.opportunity.sector} · {r.opportunity.region} · ${r.opportunity.ticket}M · {r.opportunity.yieldPct}% yield
                      </p>
                    </div>
                    <p className="text-2xl font-semibold text-white">{pct}%</p>
                  </div>
                  <div
                    className="h-2 rounded-full bg-slate-800"
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${r.opportunity.codename} match score`}
                  >
                    <div className="h-2 rounded-full bg-blue-400" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-xs text-slate-400">
                    Similarity {Math.round(r.similarity * 100)}% × governance weight {r.governanceWeight.toFixed(2)}² ={" "}
                    {r.governanceFactor.toFixed(2)}
                  </p>
                  {blocked && (
                    <p className="flex items-start gap-2 text-xs text-red-200">
                      <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden /> BLOCKED: {r.boundary.reason}
                    </p>
                  )}
                  {r.outOfMandate && !blocked && (
                    <p className="text-xs text-amber-300">Outside your geographic mandate.</p>
                  )}
                </Panel>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function VerificationPanel({
  verification,
  advance,
}: {
  verification: Record<string, VerificationState>
  advance: (key: string) => void
}) {
  return (
    <Panel className="space-y-3">
      <Note>Simulated. In production these states come from accreditation and background check providers.</Note>
      <ul className="space-y-2">
        {Object.entries(verification).map(([key, state]) => (
          <li key={key} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 px-3 py-2">
            <div className="flex items-center gap-3">
              <p className="text-sm text-slate-100">{key}</p>
              <StatusBadge status={state} />
            </div>
            <Button size="sm" variant="outline" disabled={state === "Cleared"} onClick={() => advance(key)}>
              {state === "Not started" ? "Start check" : state === "In review" ? "Simulate clearance" : "Cleared"}
            </Button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
