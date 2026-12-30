"use client"

import { useState } from "react"
import { CheckCircle2, Circle, Lock, ShieldAlert } from "lucide-react"
import { Note, Panel, StatusBadge } from "@/components/ci/shared"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  ADMIN_STEPS,
  createSeedCases,
  evaluateCase,
  queueCounts,
  releaseMatch,
  setForeignRatio,
  setManualHold,
  validateAudit,
  verifyIntake,
  type QueueCase,
  type StepState,
} from "@/lib/capital-intelligence/command-center"

const tabClass = "data-[state=active]:bg-slate-800 data-[state=active]:text-white text-slate-400"

const STEP_STYLES: Record<StepState, string> = {
  done: "border-emerald-500/40 text-emerald-200",
  current: "border-blue-500/50 bg-blue-500/10 text-white",
  locked: "border-slate-800 text-slate-500",
  blocked: "border-red-500/40 bg-red-500/10 text-red-200",
}

function StepIcon({ state }: { state: StepState }) {
  if (state === "done") return <CheckCircle2 className="size-4 text-emerald-400" aria-hidden />
  if (state === "blocked") return <ShieldAlert className="size-4 text-red-300" aria-hidden />
  if (state === "locked") return <Lock className="size-4" aria-hidden />
  return <Circle className="size-4 text-blue-300" aria-hidden />
}

export function CommandCenter() {
  const [cases, setCases] = useState<QueueCase[]>(createSeedCases)
  const [tab, setTab] = useState("queues")
  const [selectedId, setSelectedId] = useState(cases[0].id)

  const selected = cases.find((c) => c.id === selectedId) ?? cases[0]
  const update = (id: string, fn: (c: QueueCase) => QueueCase) =>
    setCases((all) => all.map((c) => (c.id === id ? fn(c) : c)))
  const counts = queueCounts(cases)

  return (
    <div className="space-y-6">
      <Note>
        Interactive prototype of the Administrative Dashboard (Command Center) in the Dashboard Workflow Designs document.
        State lives in this browser session only. Cases are anonymized samples and no Supabase queue is read or written.
      </Note>

      <dl className="grid gap-3 sm:grid-cols-4">
        {[
          { label: "Pending intakes", value: counts.pendingIntake },
          { label: "Document audits", value: counts.pendingAudit },
          { label: "Bad-actor warnings", value: counts.warningFlags },
          { label: "Statutory freezes", value: counts.frozen },
        ].map((s) => (
          <Panel key={s.label} className="p-4">
            <dt className="text-xs uppercase tracking-wider text-slate-400">{s.label}</dt>
            <dd className="mt-1 text-2xl font-semibold text-white">{s.value}</dd>
          </Panel>
        ))}
      </dl>

      <Tabs value={tab} onValueChange={setTab} className="space-y-6">
        <TabsList className="h-auto flex-wrap bg-slate-900">
          <TabsTrigger value="queues" className={tabClass}>Gatekeeper queues</TabsTrigger>
          <TabsTrigger value="iq" className={tabClass}>IQ overlays</TabsTrigger>
          <TabsTrigger value="eq" className={tabClass}>EQ alignment</TabsTrigger>
          <TabsTrigger value="statutory" className={tabClass}>Statutory override</TabsTrigger>
        </TabsList>

        <TabsContent value="queues" className="space-y-4">
          <ol className="grid gap-2 sm:grid-cols-4" aria-label="Administrative workflow">
            {ADMIN_STEPS.map((s) => (
              <li key={s.key} className="rounded-lg border border-slate-800 p-3">
                <p className="text-sm font-medium text-white">{s.step}</p>
                <p className="mt-1 text-xs text-blue-300/80">{s.layer}</p>
                <p className="mt-1 text-xs text-slate-400">{s.focus}</p>
              </li>
            ))}
          </ol>

          <ul className="space-y-3">
            {cases.map((c) => {
              const e = evaluateCase(c)
              return (
                <li key={c.id}>
                  <Panel className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-white">{c.codename}</h3>
                        <p className="text-xs text-slate-400">
                          {c.kind} · {c.payload.jurisdiction} · Tri-Factor {e.score.total}/1000
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {e.sponsorFlagged && <StatusBadge status="Conflict" />}
                        {e.frozen && <StatusBadge status="Blocked" />}
                        {c.matchReleased && <StatusBadge status="Complete" />}
                      </div>
                    </div>

                    <ol className="grid gap-2 sm:grid-cols-4">
                      {ADMIN_STEPS.map((s) => (
                        <li
                          key={s.key}
                          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${STEP_STYLES[e.steps[s.key]]}`}
                        >
                          <StepIcon state={e.steps[s.key]} />
                          <span>
                            {s.step}
                            <span className="sr-only"> {e.steps[s.key]}</span>
                          </span>
                        </li>
                      ))}
                    </ol>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={c.intakeVerified}
                        onClick={() => update(c.id, verifyIntake)}
                      >
                        Verify intake
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!c.intakeVerified || c.auditValidated}
                        onClick={() => update(c.id, validateAudit)}
                      >
                        Validate audit
                      </Button>
                      <Button size="sm" disabled={!e.canRelease} onClick={() => update(c.id, releaseMatch)}>
                        Release secure bridge
                      </Button>
                    </div>

                    {!c.matchReleased && e.releaseBlockers.length > 0 && (
                      <ul className="space-y-1 text-xs text-amber-300">
                        {e.releaseBlockers.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </Panel>
                </li>
              )
            })}
          </ul>
        </TabsContent>

        <TabsContent value="iq" className="grid gap-3 md:grid-cols-2">
          {cases.map((c) => {
            const { score } = evaluateCase(c)
            const pillars = [
              { id: "A", name: "Asset quality", value: score.pillarA, max: 400 },
              { id: "B", name: "Sponsor integrity", value: score.pillarB, max: 300 },
              { id: "C", name: "Governance and boundaries", value: score.pillarC, max: 300 },
            ]
            return (
              <Panel key={c.id} className="space-y-3">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-base font-semibold text-white">{c.codename}</h3>
                  <p className="text-2xl font-semibold text-white">
                    {score.total}
                    <span className="text-sm font-normal text-slate-400"> / 1000</span>
                  </p>
                </div>
                {pillars.map((p) => (
                  <div key={p.id} className="space-y-1">
                    <div className="flex justify-between text-xs text-slate-300">
                      <span>{p.name}</span>
                      <span>
                        {Math.round(p.value)} / {p.max}
                      </span>
                    </div>
                    <div
                      className="h-2 rounded-full bg-slate-800"
                      role="progressbar"
                      aria-label={`${c.codename} ${p.name}`}
                      aria-valuenow={Math.round(p.value)}
                      aria-valuemin={0}
                      aria-valuemax={p.max}
                    >
                      <div
                        className="h-2 rounded-full bg-blue-400"
                        style={{ width: `${(p.value / p.max) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
                {score.sponsorOverride && (
                  <p className="text-xs text-red-200">Sponsor integrity forced to 0 by an active fraud or PEP flag.</p>
                )}
              </Panel>
            )
          })}
        </TabsContent>

        <TabsContent value="eq" className="space-y-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Select a case">
            {cases.map((c) => (
              <Button
                key={c.id}
                size="sm"
                variant={c.id === selected.id ? "default" : "outline"}
                onClick={() => setSelectedId(c.id)}
              >
                {c.codename}
              </Button>
            ))}
          </div>
          <Panel className="space-y-5">
            <h3 className="text-base font-semibold text-white">{selected.codename}: character vetting</h3>
            <div className="space-y-2">
              <Label htmlFor="eq-score" className="text-slate-200">
                Relationship alignment score (0 to 100)
              </Label>
              <Input
                id="eq-score"
                type="number"
                min={0}
                max={100}
                value={selected.eqScore}
                onChange={(e) =>
                  update(selected.id, (c) => ({
                    ...c,
                    eqScore: Math.min(Math.max(Number(e.target.value) || 0, 0), 100),
                  }))
                }
                className="max-w-32 border-slate-700 bg-slate-900 text-slate-100"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="eq-note" className="text-slate-200">
                Relationship alignment report
              </Label>
              <Textarea
                id="eq-note"
                rows={4}
                value={selected.eqNote}
                onChange={(e) => update(selected.id, (c) => ({ ...c, eqNote: e.target.value }))}
                placeholder="Log character vetting findings, references and relationship notes."
                className="border-slate-700 bg-slate-900 text-slate-100"
              />
            </div>
            <div className="flex items-start justify-between gap-4 rounded-lg border border-slate-800 p-4">
              <div>
                <Label htmlFor="eq-hold" className="text-slate-200">
                  Manual override: hold match
                </Label>
                <p className="mt-1 text-xs text-slate-400">
                  Blocks release of the secure bridge. It never lifts a statutory freeze.
                </p>
              </div>
              <Switch
                id="eq-hold"
                checked={selected.manualHold}
                onCheckedChange={(v) => update(selected.id, (c) => setManualHold(c, v))}
              />
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="statutory" className="space-y-4">
          <Note>
            Philippine assets above 40.0% foreign ownership are frozen automatically. Change a ratio to see the freeze apply
            or lift. A freeze also revokes any match already released.
          </Note>
          <ul className="grid gap-3 md:grid-cols-2">
            {cases.map((c) => {
              const e = evaluateCase(c)
              const isPH = c.payload.jurisdiction === "PH"
              return (
                <li key={c.id}>
                  <Panel className={`space-y-3 ${e.frozen ? "border-red-500/40" : ""}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-white">{c.codename}</h3>
                        <p className="text-xs text-slate-400">{c.payload.jurisdiction}</p>
                      </div>
                      <StatusBadge status={e.frozen ? "Blocked" : "Complete"} />
                    </div>
                    {isPH ? (
                      <div className="space-y-2">
                        <Label htmlFor={`fr-${c.id}`} className="text-slate-200">
                          Foreign equity (%)
                        </Label>
                        <Input
                          id={`fr-${c.id}`}
                          type="number"
                          min={0}
                          max={100}
                          step={0.1}
                          value={Number((c.payload.governance.foreignRatio * 100).toFixed(1))}
                          onChange={(ev) =>
                            update(c.id, (x) =>
                              setForeignRatio(x, Math.min(Math.max(Number(ev.target.value) || 0, 0), 100) / 100),
                            )
                          }
                          className="max-w-32 border-slate-700 bg-slate-900 text-slate-100"
                        />
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">The 40% ceiling applies to Philippine assets only.</p>
                    )}
                    {e.frozen && <p className="text-xs text-red-200">FROZEN: {e.freezeReason}</p>}
                  </Panel>
                </li>
              )
            })}
          </ul>
        </TabsContent>
      </Tabs>
    </div>
  )
}
