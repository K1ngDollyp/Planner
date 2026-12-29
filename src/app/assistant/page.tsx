import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { AssistantWorkspace } from "@/components/assistant/assistant-workspace";
import { getAssistantWorkspaceData } from "@/lib/data/assistant";

async function AssistantContent() {
  const data = await getAssistantWorkspaceData();

  return (
    <WorkspaceShell
      active="assistant"
      userDisplayName={data.profile?.full_name ?? data.userEmail}
      isAuthenticated={data.isAuthenticated}
    >
      <AssistantWorkspace data={data} />
    </WorkspaceShell>
  );
}

export default function AssistantPage() {
  return (
    <Suspense
      fallback={
        <WorkspaceShell active="assistant">
          <div className="content text-[12px] text-[var(--muted)]">
            Loading Grounded AI Assistant...
          </div>
        </WorkspaceShell>
      }
    >
      <AssistantContent />
    </Suspense>
  );
}
