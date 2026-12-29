import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { CommandCenterView } from "@/components/dashboard/command-center-view";
import { getDashboardSnapshot } from "@/lib/data/workspace";

async function HomeContent() {
  const snapshot = await getDashboardSnapshot();

  return (
    <WorkspaceShell
      active="home"
      userDisplayName={snapshot.profile?.full_name ?? snapshot.userEmail}
      isAuthenticated={snapshot.isAuthenticated}
    >
      <CommandCenterView snapshot={snapshot} />
    </WorkspaceShell>
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <WorkspaceShell active="home">
          <div className="content text-[12px] text-[var(--muted)]">
            Loading Command Center...
          </div>
        </WorkspaceShell>
      }
    >
      <HomeContent />
    </Suspense>
  );
}
