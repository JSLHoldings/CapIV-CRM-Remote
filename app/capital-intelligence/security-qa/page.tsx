"use client"

import { useState } from "react"
import { ModuleShell, Note, Panel, StatusBadge, selectTriggerClass } from "@/components/ci/shared"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  IP_LEGALITY,
  PROTOCOL_STATUSES,
  QA_ITEMS,
  QA_SYNC_ITEMS,
  SECURITY_CONTROLS,
  type ProtocolStatus,
} from "@/lib/capital-intelligence/blueprint-data"

function StatusSelect({
  value,
  onChange,
  label,
}: {
  value: ProtocolStatus
  onChange: (v: ProtocolStatus) => void
  label: string
}) {
  return (
    <div className="flex items-center gap-2">
      <StatusBadge status={value} />
      <Select value={value} onValueChange={(v) => onChange(v as ProtocolStatus)}>
        <SelectTrigger className={`${selectTriggerClass} h-8 w-36`} aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PROTOCOL_STATUSES.map((s) => (
            <SelectItem key={s} value={s}>
              {s}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export default function SecurityQaPage() {
  const [statuses, setStatuses] = useState<Record<string, ProtocolStatus>>(() => ({
    ...Object.fromEntries(QA_ITEMS.map((i) => [i.id, i.status])),
    ...Object.fromEntries(QA_SYNC_ITEMS.map((i) => [i.id, i.status])),
    ...Object.fromEntries(SECURITY_CONTROLS.map((i) => [i.id, i.status])),
  }))
  const set = (id: string) => (v: ProtocolStatus) => setStatuses((s) => ({ ...s, [id]: v }))

  return (
    <ModuleShell
      title="Security and QA Protocols"
      description="IP provenance, continuous quality assurance and mandatory technical security controls."
    >
      <Note>
        Status changes here are for the current session only. Document classification: Founder-CEO internal and authorized
        technical use only.
      </Note>

      <section className="space-y-3" aria-labelledby="ip-heading">
        <h2 id="ip-heading" className="text-lg font-semibold text-white">IP legality and provenance</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {IP_LEGALITY.map((i) => (
            <Panel key={i.title}>
              <h3 className="text-base font-semibold text-white">{i.title}</h3>
              <p className="mt-2 text-sm text-slate-300">{i.detail}</p>
            </Panel>
          ))}
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="qa-heading">
        <h2 id="qa-heading" className="text-lg font-semibold text-white">Continuous quality assurance</h2>
        <div className="space-y-3">
          {QA_ITEMS.map((item) => (
            <Panel key={item.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 max-w-2xl">
                  <h3 className="text-base font-semibold text-white">{item.title}</h3>
                  <p className="mt-1 text-sm text-slate-300">{item.detail}</p>
                  {item.note && <p className="mt-2 text-xs text-blue-300/80">{item.note}</p>}
                </div>
                <StatusSelect value={statuses[item.id]} onChange={set(item.id)} label={`Update status for ${item.title}`} />
              </div>
            </Panel>
          ))}
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="sync-heading">
        <h2 id="sync-heading" className="text-lg font-semibold text-white">QA and synchronization checklist</h2>
        <div className="space-y-3">
          {QA_SYNC_ITEMS.map((item) => (
            <Panel key={item.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 max-w-2xl">
                  <h3 className="text-base font-semibold text-white">{item.title}</h3>
                  <p className="mt-1 text-sm text-slate-300">{item.detail}</p>
                  {item.note && <p className="mt-2 text-xs text-blue-300/80">{item.note}</p>}
                </div>
                <StatusSelect value={statuses[item.id]} onChange={set(item.id)} label={`Update status for ${item.title}`} />
              </div>
            </Panel>
          ))}
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="sec-heading">
        <h2 id="sec-heading" className="text-lg font-semibold text-white">Technical security controls</h2>
        <div className="space-y-3">
          {SECURITY_CONTROLS.map((item) => (
            <Panel key={item.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 max-w-2xl">
                  <p className="text-xs uppercase tracking-wider text-blue-300/80">{item.area}</p>
                  <p className="mt-1 text-sm text-slate-200">{item.control}</p>
                </div>
                <StatusSelect value={statuses[item.id]} onChange={set(item.id)} label={`Update status for ${item.area}`} />
              </div>
            </Panel>
          ))}
        </div>
      </section>
    </ModuleShell>
  )
}
