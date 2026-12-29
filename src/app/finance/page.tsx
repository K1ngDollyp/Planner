import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { FinanceWorkspace } from "@/components/finance/finance-workspace";
import { getFinanceWorkspaceData } from "@/lib/data/finance";

async function FinanceContent() {
  const data = await getFinanceWorkspaceData();

  return (
    <WorkspaceShell
      active="finance"
      userDisplayName={data.profile?.full_name ?? data.userEmail}
      isAuthenticated={data.isAuthenticated}
    >
      <FinanceWorkspace data={data} />
    </WorkspaceShell>
  );
}

export default function FinancePage() {
  return (
    <Suspense
      fallback={
        <WorkspaceShell active="finance">
          <div className="content text-[12px] text-[var(--muted)]">
            Loading Financial Goal Tracker...
          </div>
        </WorkspaceShell>
      }
    >
      <FinanceContent />
    </Suspense>
  );
}
