import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { JournalWorkspace } from "@/components/journal/journal-workspace";
import { getJournalWorkspaceData } from "@/lib/data/journal";

async function JournalContent({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const [data, params] = await Promise.all([
    getJournalWorkspaceData(),
    searchParams,
  ]);

  return (
    <WorkspaceShell
      active="journal"
      userDisplayName={data.profile?.full_name ?? data.userEmail}
      isAuthenticated={data.isAuthenticated}
    >
      <JournalWorkspace data={data} openNewOnMount={params.new === "1"} />
    </WorkspaceShell>
  );
}

export default function JournalPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <WorkspaceShell active="journal">
          <div className="content text-[12px] text-[var(--muted)]">
            Loading Private Journal...
          </div>
        </WorkspaceShell>
      }
    >
      <JournalContent searchParams={searchParams} />
    </Suspense>
  );
}
