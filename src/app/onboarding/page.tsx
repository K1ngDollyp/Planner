import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { getDashboardSnapshot } from "@/lib/data/workspace";

async function OnboardingContent() {
  const snapshot = await getDashboardSnapshot();

  return (
    <WorkspaceShell
      active="onboarding"
      userDisplayName={snapshot.profile?.full_name ?? snapshot.userEmail}
      isAuthenticated={snapshot.isAuthenticated}
    >
      <div className="content">
        <OnboardingWizard
          initialName={snapshot.profile?.full_name ?? ""}
          initialTimezone={snapshot.profile?.timezone ?? "Africa/Lagos"}
          initialCurrency={snapshot.profile?.currency ?? "NGN"}
          initialSecondaryCurrency={snapshot.profile?.secondary_currency ?? ""}
          initialStep={snapshot.profile?.onboarding_step ?? 1}
          isSupabaseConfigured={snapshot.isSupabaseConfigured}
        />
      </div>
    </WorkspaceShell>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <WorkspaceShell active="onboarding">
          <div className="content text-[12px] text-[var(--muted)]">
            Loading onboarding setup...
          </div>
        </WorkspaceShell>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}
