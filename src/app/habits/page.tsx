import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { HabitsWorkspace } from "@/components/habits/habits-workspace";
import { getHabitsWorkspaceData } from "@/lib/data/habits";

async function HabitsContent({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const [data, params] = await Promise.all([
    getHabitsWorkspaceData(),
    searchParams,
  ]);

  return (
    <WorkspaceShell
      active="habits"
      userDisplayName={data.profile?.full_name ?? data.userEmail}
      isAuthenticated={data.isAuthenticated}
    >
      <HabitsWorkspace
        data={data}
        openNewOnMount={params.new === "1" || params.new === "log"}
      />
    </WorkspaceShell>
  );
}

export default function HabitsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <WorkspaceShell active="habits">
          <div className="content text-[12px] text-[var(--muted)]">
            Loading Habits &amp; Routines...
          </div>
        </WorkspaceShell>
      }
    >
      <HabitsContent searchParams={searchParams} />
    </Suspense>
  );
}
