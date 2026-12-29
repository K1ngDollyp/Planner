import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { ResourcesWorkspace } from "@/components/resources/resources-workspace";
import { getResourcesWorkspaceData } from "@/lib/data/resources-vision";

async function ResourcesContent() {
  const data = await getResourcesWorkspaceData();

  return (
    <WorkspaceShell
      active="resources"
      userDisplayName={data.profile?.full_name ?? data.userEmail}
      isAuthenticated={data.isAuthenticated}
    >
      <ResourcesWorkspace data={data} />
    </WorkspaceShell>
  );
}

export default function ResourcesPage() {
  return (
    <Suspense
      fallback={
        <WorkspaceShell active="resources">
          <div className="content text-[12px] text-[var(--muted)]">
            Loading Resource Library...
          </div>
        </WorkspaceShell>
      }
    >
      <ResourcesContent />
    </Suspense>
  );
}
