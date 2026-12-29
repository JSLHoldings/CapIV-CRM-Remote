import { ModuleShell } from "@/components/ci/shared"
import { SignalGateWorkspace } from "@/components/ci/signalgate"

export default function SignalGatePage() {
  return (
    <ModuleShell
      title="SignalGate"
      description="SPEC-001 v1.2 two-layer architecture: Evidence Dossier (Layer 1), signed hash handoff, and Qualification Decision (Layer 2)."
    >
      <SignalGateWorkspace />
    </ModuleShell>
  )
}
