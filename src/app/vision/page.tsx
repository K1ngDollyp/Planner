import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { VisionWorkspace } from "@/components/vision/vision-workspace";
import { getVisionWorkspaceData } from "@/lib/data/resources-vision";

async function VisionContent() {
  const data = await getVisionWorkspaceData();

  return (
    <WorkspaceShell
      active="vision"
      userDisplayName={data.profile?.full_name ?? data.userEmail}
      isAuthenticated={data.isAuthenticated}
    >
      <VisionWorkspace data={data} />
    </WorkspaceShell>
  );
}

export default function VisionPage() {
  return (
    <Suspense
      fallback={
        <WorkspaceShell active="vision">
          <div className="content text-[12px] text-[var(--muted)]">
            Loading 2027 Vision Board...
          </div>
        </WorkspaceShell>
      }
    >
      <VisionContent />
    </Suspense>
  );
}
