"use client"

import { useState } from "react"
import { Panel, Note } from "@/components/ci/shared"
import {
  HARD_STOP_CATEGORIES,
  RECONCILIATION_STATUSES,
  VERIFICATION_LEVELS,
  checkHandoffInvariant,
  decide,
  publishDossier,
  readinessScore,
  reviseDossier,
  scoreDimensions,
  seedDossier,
  type AtomicClaim,
  type EvidenceDossier,
  type HandoffResult,
  type HardStop,
  type PublishedDossier,
} from "@/lib/capital-intelligence/signalgate"

const field = "rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
const btn =
  "rounded-md bg-sky-600 px-3 py-1.5 text-sm font-medium text-slate-50 hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40"
const ghostBtn = "rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800"

const decisionTone = { PASS: "text-red-400", "FOLLOW-UP": "text-amber-400", GO: "text-emerald-400" } as const

export function SignalGateWorkspace() {
  const [dossier, setDossier] = useState<EvidenceDossier>(seedDossier)
  const [published, setPublished] = useState<PublishedDossier | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [tamper, setTamper] = useState(false)
  const [handoff, setHandoff] = useState<HandoffResult | null>(null)
  const [hardStops, setHardStops] = useState<HardStop[]>([])
  const [override, setOverride] = useState("")
  const [seniorApproval, setSeniorApproval] = useState(false)

  function updateClaim(id: string, patch: Partial<AtomicClaim>) {
    const claims = dossier.claims.map((c) => (c.id === id ? { ...c, ...patch } : c))
    setDossier(dossier.approved ? reviseDossier(dossier, { claims }) : { ...dossier, claims })
    setPublished(null)
    setHandoff(null)
  }

  async function approveAndPublish() {
    const approved = { ...dossier, approved: true, approvedBy: "CapIV Reviewer (admin)" }
    const result = await publishDossier(approved)
    if (!result.ok) return setErrors(result.errors)
    setErrors([])
    setDossier(approved)
    setPublished(result.published)
    setHandoff(null)
  }

  async function runLayer2() {
    if (!published) return
    const input = tamper
      ? { ...published, dossier: { ...published.dossier, claims: published.dossier.claims.map((c, i) => (i === 1 ? { ...c, text: `${c.text} (edited)` } : c)) } }
      : published
    setHandoff(await checkHandoffInvariant(input, published.hash, dossier.version))
  }

  function reset() {
    setDossier(seedDossier())
    setPublished(null)
    setErrors([])
    setHandoff(null)
    setHardStops([])
    setOverride("")
    setSeniorApproval(false)
    setTamper(false)
  }

  const dimensions = handoff?.ok && published ? scoreDimensions(published.dossier) : null
  const result =
    dimensions && published
      ? decide({ dimensions, hardStops, stage: published.dossier.stage, claims: published.dossier.claims, seniorApproval, overrideRationale: override })
      : null

  return (
    <div className="flex flex-col gap-6">
      <Note>
        SPEC-001 v1.2 demo. Layer 1 produces facts only; Layer 2 runs only on an approved, hash-matched dossier and fails closed otherwise.
        Scoring uses symbolic equal weights — production weights stay in the rule pack.
      </Note>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">Layer 1 — Evidence Assurance (C · L · E)</h2>
            <p className="text-sm text-slate-400">
              Dossier {dossier.id} · v{dossier.version} · {dossier.stage} ·{" "}
              {dossier.approved ? <span className="text-emerald-400">Approved</span> : <span className="text-amber-400">Draft — awaiting reviewer</span>}
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" className={ghostBtn} onClick={reset}>Reset</button>
            <button type="button" className={btn} onClick={approveAndPublish} disabled={dossier.approved && !!published}>
              Approve &amp; publish dossier
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-400">
              <tr>
                <th className="py-2 pr-3">Claim</th>
                <th className="py-2 pr-3">Family</th>
                <th className="py-2 pr-3">Reconciliation</th>
                <th className="py-2 pr-3">Verification</th>
                <th className="py-2 pr-3">Grade</th>
                <th className="py-2">Reviewed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-200">
              {dossier.claims.map((c) => (
                <tr key={c.id}>
                  <td className="py-2 pr-3">
                    <span className="font-mono text-xs text-slate-500">{c.id}</span> {c.text}
                    {c.critical && <span className="ml-2 text-xs text-amber-400">critical</span>}
                  </td>
                  <td className="py-2 pr-3 text-slate-400">{c.family}</td>
                  <td className="py-2 pr-3">
                    <select aria-label={`Reconciliation for ${c.id}`} className={field} value={c.reconciliation} onChange={(e) => updateClaim(c.id, { reconciliation: e.target.value as AtomicClaim["reconciliation"] })}>
                      {RECONCILIATION_STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="py-2 pr-3">
                    <select aria-label={`Verification for ${c.id}`} className={field} value={c.verification} onChange={(e) => updateClaim(c.id, { verification: e.target.value as AtomicClaim["verification"] })}>
                      {VERIFICATION_LEVELS.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="py-2 pr-3 font-mono">{c.grade}</td>
                  <td className="py-2">
                    <input type="checkbox" aria-label={`Reviewed ${c.id}`} checked={c.reviewed} onChange={(e) => updateClaim(c.id, { reviewed: e.target.checked })} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-3 text-sm text-slate-400">
          Gaps: {dossier.gaps.map((g) => `${g.priority} ${g.description}`).join(" · ")}
        </p>
        {published && <p className="mt-2 break-all font-mono text-xs text-slate-500">SHA-256 {published.hash}</p>}
        {errors.length > 0 && <ul className="mt-2 text-sm text-red-400">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        <p className="mt-2 text-xs text-slate-500">Editing an approved dossier creates a new version and withdraws approval.</p>
      </Panel>

      <Panel>
        <h2 className="text-lg font-semibold text-slate-100">Handoff Invariant</h2>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" checked={tamper} onChange={(e) => { setTamper(e.target.checked); setHandoff(null) }} />
            Simulate tampered dossier
          </label>
          <button type="button" className={btn} onClick={runLayer2} disabled={!published}>Run Layer 2</button>
          {!published && <span className="text-sm text-slate-500">Approve and publish the dossier first.</span>}
        </div>
        {handoff && (
          <p className={`mt-3 text-sm ${handoff.ok ? "text-emerald-400" : "text-red-400"}`}>
            {handoff.ok
              ? `Handoff signed: ${handoff.handoff.dossierId} v${handoff.handoff.version} by ${handoff.handoff.approvedBy}`
              : `Failed closed — ${handoff.reason}. No score, no decision, no output.`}
          </p>
        )}
      </Panel>

      {dimensions && result && (
        <Panel>
          <h2 className="text-lg font-semibold text-slate-100">Layer 2 — Scoring, Matching &amp; Decision (A · R)</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(dimensions).map(([name, value]) => (
              <div key={name} className="rounded-md border border-slate-800 p-3">
                <p className="text-xs text-slate-400">{name}</p>
                <p className="text-xl font-semibold text-slate-100">{value}</p>
              </div>
            ))}
            <div className="rounded-md border border-sky-700 p-3">
              <p className="text-xs text-slate-400">Readiness score</p>
              <p className="text-xl font-semibold text-sky-400">{readinessScore(dimensions)}</p>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2">
            <p className="text-sm font-medium text-slate-200">Hard stops (always supersede the score)</p>
            {HARD_STOP_CATEGORIES.map((h) => (
              <label key={h} className="flex items-center gap-2 text-sm text-slate-300">
                <input type="checkbox" checked={hardStops.includes(h)} onChange={(e) => setHardStops(e.target.checked ? [...hardStops, h] : hardStops.filter((x) => x !== h))} />
                {h}
              </label>
            ))}
            {hardStops.length > 0 && (
              <input className={`${field} mt-1 max-w-md py-1.5 text-sm`} placeholder="Reviewer override rationale (optional, audited)" value={override} onChange={(e) => setOverride(e.target.value)} />
            )}
            <label className="mt-2 flex items-center gap-2 text-sm text-slate-300">
              <input type="checkbox" checked={seniorApproval} onChange={(e) => setSeniorApproval(e.target.checked)} />
              Senior reviewer approves GO
            </label>
          </div>

          <div className="mt-5 rounded-md border border-slate-800 p-4">
            <p className="text-sm text-slate-400">
              Recommendation <span className={`font-semibold ${decisionTone[result.recommendation]}`}>{result.recommendation}</span>
              {" · "}Decision <span className={`text-lg font-bold ${decisionTone[result.decision]}`}>{result.decision}</span>
            </p>
            <ul className="mt-2 list-disc pl-5 text-sm text-slate-300">
              {result.reasons.map((r) => <li key={r}>{r}</li>)}
            </ul>
          </div>
        </Panel>
      )}
    </div>
  )
}
