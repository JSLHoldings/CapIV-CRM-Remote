"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  READINESS_DIMENSIONS,
  readinessScore,
  scoreDimensions,
  seedDossier,
  type GapPriority,
} from "@/lib/capital-intelligence/signalgate"

const PRIORITY_LABEL: Record<GapPriority, string> = {
  P0: "Hard stop",
  P1: "Decision-critical",
  P2: "Diligence-critical",
  P3: "Confirmatory",
}

export function SignalGateDiligencePanel() {
  const [dossier, setDossier] = useState(seedDossier)

  const dimensions = useMemo(() => scoreDimensions(dossier), [dossier])
  const score = readinessScore(dimensions)
  const unreviewedCritical = dossier.claims.filter((c) => c.critical && !c.reviewed)

  const resolveGap = (id: string) =>
    setDossier((d) => ({ ...d, version: d.version + 1, approved: false, gaps: d.gaps.filter((g) => g.id !== id) }))

  const markReviewed = (id: string) =>
    setDossier((d) => ({ ...d, claims: d.claims.map((c) => (c.id === id ? { ...c, reviewed: true } : c)) }))

  return (
    <section aria-labelledby="sg-diligence-heading" className="px-4 pt-6 md:px-6">
      <Card className="flex flex-col gap-5 p-5">
        <header className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
          <div className="flex flex-col gap-1">
            <h2 id="sg-diligence-heading" className="text-lg font-semibold text-balance">
              SignalGate diligence readiness
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Dossier {dossier.id} v{dossier.version} · {dossier.stage}. Gaps are ranked P0 to P3 and feed the readiness score.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex flex-col items-end">
              <span className="text-2xl font-semibold tabular-nums">{score}</span>
              <span className="text-xs text-muted-foreground">Readiness</span>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/capital-intelligence/signalgate">Open SignalGate</Link>
            </Button>
          </div>
        </header>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">Open diligence gaps</h3>
            {dossier.gaps.length === 0 ? (
              <p className="text-sm text-muted-foreground">No open gaps.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {dossier.gaps.map((gap) => (
                  <li key={gap.id} className="flex items-center justify-between gap-3 rounded-md border p-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <Badge variant={gap.priority === "P0" || gap.priority === "P1" ? "destructive" : "secondary"}>
                          {gap.priority}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{PRIORITY_LABEL[gap.priority]}</span>
                      </div>
                      <p className="text-sm leading-relaxed">{gap.description}</p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => resolveGap(gap.id)}>
                      Mark supplied
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            <h3 className="pt-2 text-sm font-medium">Critical claims awaiting review</h3>
            {unreviewedCritical.length === 0 ? (
              <p className="text-sm text-muted-foreground">All critical claims reviewed.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {unreviewedCritical.map((claim) => (
                  <li key={claim.id} className="flex items-center justify-between gap-3 rounded-md border p-3">
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-muted-foreground">
                        {claim.family} · {claim.reconciliation} · {claim.verification}
                      </span>
                      <p className="text-sm leading-relaxed">{claim.text}</p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => markReviewed(claim.id)}>
                      Reviewed
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">Readiness dimensions</h3>
            <ul className="flex flex-col gap-2">
              {READINESS_DIMENSIONS.map((dim) => (
                <li key={dim} className="flex flex-col gap-1">
                  <div className="flex justify-between text-sm">
                    <span>{dim}</span>
                    <span className="tabular-nums text-muted-foreground">{dimensions[dim]}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${dimensions[dim]}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">
          Sample dossier for illustration. Changes here are not saved. Informational only; subject to human review and approval.
        </p>
      </Card>
    </section>
  )
}
