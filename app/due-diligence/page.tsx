"use client"

import { ProtectedRoute } from "@/components/protected-route"
import { DashboardShell } from "@/components/dashboard-shell"
import { CapIVIQWorkspace } from "@/components/capiv-iq"
import { SignalGateDiligencePanel } from "@/components/ci/signalgate-diligence-panel"

export default function DueDiligencePage() {
  return (
    <ProtectedRoute>
      <DashboardShell>
        <SignalGateDiligencePanel />
        <CapIVIQWorkspace defaultTab="due-diligence" />
      </DashboardShell>
    </ProtectedRoute>
  )
}
