import { ModuleShell } from "@/components/ci/shared"
import { MemberWorkspace } from "@/components/ci/member-workspace"

export default function WorkspacePage() {
  return (
    <ModuleShell
      title="Member Workspace"
      description="Mandate matrix, secure intake, anonymized matching and verification status from the dashboard workflow design."
    >
      <MemberWorkspace />
    </ModuleShell>
  )
}
