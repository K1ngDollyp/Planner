import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { AnalyticsWorkspace } from "@/components/analytics/analytics-workspace";
import { getAnalyticsWorkspaceData } from "@/lib/data/analytics";

async function AnalyticsContent() {
  const data = await getAnalyticsWorkspaceData();

  return (
    <WorkspaceShell
      active="analytics"
      userDisplayName={data.profile?.full_name ?? data.userEmail}
      isAuthenticated={data.isAuthenticated}
    >
      <AnalyticsWorkspace data={data} />
    </WorkspaceShell>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense
      fallback={
        <WorkspaceShell active="analytics">
          <div className="content text-[12px] text-[var(--muted)]">
            Loading Performance Analytics...
          </div>
        </WorkspaceShell>
      }
    >
      <AnalyticsContent />
    </Suspense>
  );
}
