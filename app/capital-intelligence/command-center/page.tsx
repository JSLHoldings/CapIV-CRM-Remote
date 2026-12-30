import { ModuleShell } from "@/components/ci/shared"
import { CommandCenter } from "@/components/ci/command-center"

export default function CommandCenterPage() {
  return (
    <ModuleShell
      title="Command Center"
      description="Gatekeeper queues, IQ analytical overlays, EQ alignment and statutory overrides from the administrative dashboard design."
    >
      <CommandCenter />
    </ModuleShell>
  )
}
