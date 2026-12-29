import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { ProjectsWorkspace } from "@/components/projects/projects-workspace";
import { getProjectsWorkspaceData } from "@/lib/data/projects";

async function ProjectsContent({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const [data, params] = await Promise.all([
    getProjectsWorkspaceData(),
    searchParams,
  ]);

  return (
    <WorkspaceShell
      active="projects"
      userDisplayName={data.profile?.full_name ?? data.userEmail}
      isAuthenticated={data.isAuthenticated}
    >
      <ProjectsWorkspace data={data} openNewOnMount={params.new === "1"} />
    </WorkspaceShell>
  );
}

export default function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <WorkspaceShell active="projects">
          <div className="content text-[12px] text-[var(--muted)]">
            Loading Projects...
          </div>
        </WorkspaceShell>
      }
    >
      <ProjectsContent searchParams={searchParams} />
    </Suspense>
  );
}
