import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { ReviewsWorkspace } from "@/components/reviews/reviews-workspace";
import { getReviewsWorkspaceData } from "@/lib/data/reviews";

async function ReviewsContent() {
  const data = await getReviewsWorkspaceData();

  return (
    <WorkspaceShell
      active="reviews"
      userDisplayName={data.profile?.full_name ?? data.userEmail}
      isAuthenticated={data.isAuthenticated}
    >
      <ReviewsWorkspace data={data} />
    </WorkspaceShell>
  );
}

export default function ReviewsPage() {
  return (
    <Suspense
      fallback={
        <WorkspaceShell active="reviews">
          <div className="content text-[12px] text-[var(--muted)]">
            Loading Weekly &amp; Monthly Review Engine...
          </div>
        </WorkspaceShell>
      }
    >
      <ReviewsContent />
    </Suspense>
  );
}
