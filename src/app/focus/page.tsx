import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { FocusWorkspace } from "@/components/focus/focus-workspace";
import { getFocusWorkspaceData } from "@/lib/data/focus";

async function FocusContent() {
  const data = await getFocusWorkspaceData();

  return (
    <WorkspaceShell
      active="focus"
      userDisplayName={data.profile?.full_name ?? data.userEmail}
      isAuthenticated={data.isAuthenticated}
    >
      <FocusWorkspace data={data} />
    </WorkspaceShell>
  );
}

export default function FocusPage() {
  return (
    <Suspense
      fallback={
        <WorkspaceShell active="focus">
          <div className="content text-[12px] text-[var(--muted)]">
            Loading Focus Timer...
          </div>
        </WorkspaceShell>
      }
    >
      <FocusContent />
    </Suspense>
  );
}
