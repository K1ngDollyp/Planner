import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { SettingsForm } from "@/components/settings/settings-form";
import { getDashboardSnapshot } from "@/lib/data/workspace";

async function SettingsContent() {
  const snapshot = await getDashboardSnapshot();

  return (
    <WorkspaceShell
      active="settings"
      userDisplayName={snapshot.profile?.full_name ?? snapshot.userEmail}
      isAuthenticated={snapshot.isAuthenticated}
    >
      <div className="content section-content">
        <div className="section-page-heading">
          <div>
            <div className="eyebrow">
              <span className="spark">✳</span>MAKE IT YOURS
            </div>
            <h1>
              Settings <span>&amp; preferences.</span>
            </h1>
            <p className="welcome-sub">
              Set up your workspace around the way you live and work.
            </p>
          </div>
        </div>

        <SettingsForm
          profile={snapshot.profile}
          preferences={snapshot.preferences}
          userEmail={snapshot.userEmail}
          isSupabaseConfigured={snapshot.isSupabaseConfigured}
          isAuthenticated={snapshot.isAuthenticated}
        />
      </div>
    </WorkspaceShell>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <WorkspaceShell active="settings">
          <div className="content text-[12px] text-[var(--muted)]">
            Loading settings...
          </div>
        </WorkspaceShell>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
