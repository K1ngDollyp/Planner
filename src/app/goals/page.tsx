import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { GoalsWorkspace } from "@/components/goals/goals-workspace";
import { getGoalsWorkspaceData } from "@/lib/data/goals";

async function GoalsPageContent({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const [data, params] = await Promise.all([
    getGoalsWorkspaceData(),
    searchParams,
  ]);

  return (
    <WorkspaceShell
      active="goals"
      userDisplayName={data.profile?.full_name ?? data.userEmail}
      isAuthenticated={data.isAuthenticated}
    >
      <GoalsWorkspace data={data} openNewOnMount={params.new === "1"} />
    </WorkspaceShell>
  );
}

export default function GoalsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <WorkspaceShell active="goals">
          <div className="content text-[12px] text-[var(--muted)]">
            Loading Goals &amp; Roadmaps...
          </div>
        </WorkspaceShell>
      }
    >
      <GoalsPageContent searchParams={searchParams} />
    </Suspense>
  );
}
