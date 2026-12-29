import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { PlannerWorkspace } from "@/components/planner/planner-workspace";
import { getPlannerWorkspaceData } from "@/lib/data/planner";

async function PlannerContent({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; goalId?: string }>;
}) {
  const [data, params] = await Promise.all([
    getPlannerWorkspaceData(),
    searchParams,
  ]);

  return (
    <WorkspaceShell
      active="planner"
      userDisplayName={data.profile?.full_name ?? data.userEmail}
      isAuthenticated={data.isAuthenticated}
    >
      <PlannerWorkspace
        data={data}
        openNewOnMount={params.new === "task" || params.new === "1"}
        initialGoalId={params.goalId ?? null}
      />
    </WorkspaceShell>
  );
}

export default function PlannerPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; goalId?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <WorkspaceShell active="planner">
          <div className="content text-[12px] text-[var(--muted)]">
            Loading Tasks &amp; Planner...
          </div>
        </WorkspaceShell>
      }
    >
      <PlannerContent searchParams={searchParams} />
    </Suspense>
  );
}
