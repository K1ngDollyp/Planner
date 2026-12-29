"use client";

import { useMemo, useState, useTransition } from "react";
import {
  Archive,
  CheckCircle2,
  Circle,
  Columns3,
  Edit3,
  ExternalLink,
  List,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  addProjectResourceAction,
  deleteProjectAction,
  updateProjectStatusAction,
  upsertProjectAction,
} from "@/lib/actions/projects";
import {
  quickUpdateTaskStatusAction,
  upsertTaskAction,
} from "@/lib/actions/tasks";
import type { ProjectsWorkspaceData } from "@/lib/data/projects";
import type {
  PriorityLevel,
  Project,
  ProjectStatus,
  ResourceType,
} from "@/types/database";

const BOARD_STATUSES: Array<{ id: ProjectStatus; label: string }> = [
  { id: "planning", label: "Planning" },
  { id: "active", label: "Active" },
  { id: "on_hold", label: "On hold" },
  { id: "completed", label: "Completed" },
];

export function ProjectsWorkspace({
  data,
  openNewOnMount = false,
}: {
  data: ProjectsWorkspaceData;
  openNewOnMount?: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState("");
  const [goalFilter, setGoalFilter] = useState("all");

  // Modal state
  const [editorOpen, setEditorOpen] = useState(openNewOnMount);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [goalId, setGoalId] = useState("");
  const [priority, setPriority] = useState<PriorityLevel>("high");
  const [status, setStatus] = useState<ProjectStatus>("active");
  const [startDate, setStartDate] = useState("");
  const [deadline, setDeadline] = useState("");
  const [notes, setNotes] = useState("");

  // Drawer inline forms
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [resTitle, setResTitle] = useState("");
  const [resUrl, setResUrl] = useState("");
  const [resType, setResType] = useState<ResourceType>("documentation");

  const goalMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of data.goals) map.set(g.id, g.title);
    return map;
  }, [data.goals]);

  const filteredProjects = useMemo(() => {
    return data.projects.filter((p) => {
      const isArchived = p.status === "archived";
      if (isArchived !== showArchived) return false;
      if (goalFilter !== "all" && p.goal_id !== goalFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !p.name.toLowerCase().includes(q) &&
          !(p.description ?? "").toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [data.projects, showArchived, goalFilter, search]);

  const selectedProject = useMemo(
    () => data.projects.find((p) => p.id === selectedProjectId) ?? null,
    [data.projects, selectedProjectId]
  );

  function openEditor(proj: Project | null) {
    setEditingProject(proj);
    setName(proj?.name ?? "");
    setDescription(proj?.description ?? "");
    setGoalId(proj?.goal_id ?? "");
    setPriority(proj?.priority ?? "high");
    setStatus(proj?.status ?? "active");
    setStartDate(proj?.start_date ?? "");
    setDeadline(proj?.deadline ?? "");
    setNotes(proj?.notes ?? "");
    setError(null);
    setEditorOpen(true);
  }

  function handleSaveProject(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await upsertProjectAction({
        id: editingProject?.id,
        goalId: goalId || null,
        name,
        description,
        priority,
        status,
        startDate: startDate || null,
        deadline: deadline || null,
        notes,
      });
      if (!res.ok) {
        setError(res.error ?? "Unable to save project");
        return;
      }
      setEditorOpen(false);
      setEditingProject(null);
    });
  }

  function getProjectTaskStats(projectId: string) {
    const pTasks = data.tasks.filter(
      (t) => t.project_id === projectId && t.status !== "cancelled"
    );
    const done = pTasks.filter((t) => t.status === "completed").length;
    const pct = pTasks.length > 0 ? Math.round((done / pTasks.length) * 100) : 0;
    return { total: pTasks.length, done, pct, tasks: pTasks };
  }

  return (
    <div className="content section-content">
      <div className="section-page-heading">
        <div>
          <div className="eyebrow">
            <span className="spark">✳</span>STRUCTURED EXECUTION
          </div>
          <h1>
            Projects <span>&amp; initiatives.</span>
          </h1>
          <p className="welcome-sub">
            Manage focused deliverables independently or link them directly to your annual goals.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openEditor(null)}
          className="setup-button cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> New project
        </button>
      </div>

      {!data.isSupabaseConfigured && (
        <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-[12px] text-amber-200">
          Connect Supabase in <code>.env.local</code> to create and manage projects.
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3 mb-5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode("kanban")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-medium cursor-pointer ${
              viewMode === "kanban"
                ? "bg-[#8170d4]/20 text-[#c5baff] border border-[#8976da]/50"
                : "text-[var(--muted)]"
            }`}
          >
            <Columns3 className="h-3.5 w-3.5" /> Kanban
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-medium cursor-pointer ${
              viewMode === "list"
                ? "bg-[#8170d4]/20 text-[#c5baff] border border-[#8976da]/50"
                : "text-[var(--muted)]"
            }`}
          >
            <List className="h-3.5 w-3.5" /> List
          </button>
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className={`rounded-md px-2.5 py-1.5 text-[11px] cursor-pointer ${
              showArchived
                ? "bg-amber-500/15 text-amber-200 border border-amber-500/30"
                : "text-[var(--dim)]"
            }`}
          >
            {showArchived ? "Viewing Archived" : "Archived"}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[var(--dim)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              className="rounded-md border border-[var(--line)] bg-[var(--panel)] pl-8 pr-2.5 py-1.5 text-[11px] w-44"
            />
          </div>

          <select
            value={goalFilter}
            onChange={(e) => setGoalFilter(e.target.value)}
            className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[11px] max-w-[180px]"
          >
            <option value="all">All goals</option>
            {data.goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filteredProjects.length === 0 ? (
        <section className="section-empty surface">
          <div className="section-empty-icon">⊞</div>
          <h2>{showArchived ? "No archived projects." : "No active projects yet."}</h2>
          <p>
            Create a project to group tasks, deadlines, milestones, and reference resources under a focused deliverable.
          </p>
          {!showArchived && (
            <button
              type="button"
              onClick={() => openEditor(null)}
              className="empty-action cursor-pointer"
            >
              Create your first project <span>＋</span>
            </button>
          )}
        </section>
      ) : viewMode === "kanban" && !showArchived ? (
        <div className="grid gap-3 md:grid-cols-4">
          {BOARD_STATUSES.map((col) => {
            const colProjects = filteredProjects.filter(
              (p) => p.status === col.id
            );
            return (
              <div
                key={col.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const pid = e.dataTransfer.getData("text/project-id");
                  if (!pid) return;
                  startTransition(async () => {
                    await updateProjectStatusAction(pid, col.id);
                  });
                }}
                className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3 min-h-[340px] flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between border-b border-[var(--line)] pb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                    {col.label}
                  </span>
                  <span className="rounded-full bg-[var(--bg)] px-2 py-0.5 text-[10px] text-[var(--dim)]">
                    {colProjects.length}
                  </span>
                </div>

                <div className="space-y-2.5 flex-1">
                  {colProjects.map((proj) => {
                    const stats = getProjectTaskStats(proj.id);
                    return (
                      <article
                        key={proj.id}
                        draggable
                        onDragStart={(e) =>
                          e.dataTransfer.setData("text/project-id", proj.id)
                        }
                        onClick={() => setSelectedProjectId(proj.id)}
                        className="rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3 space-y-2.5 hover:border-[#8976da]/60 cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="uppercase font-semibold text-[#b4a7ff]">
                            {proj.priority}
                          </span>
                          {proj.deadline && (
                            <span className="text-[var(--muted)]">
                              Due {proj.deadline}
                            </span>
                          )}
                        </div>
                        <h3 className="text-[13px] font-medium m-0 leading-snug">
                          {proj.name}
                        </h3>
                        {proj.goal_id && (
                          <div className="text-[10px] text-[var(--muted)] truncate">
                            Goal: {goalMap.get(proj.goal_id)}
                          </div>
                        )}
                        <div>
                          <div className="flex justify-between text-[10px] text-[var(--dim)] mb-1">
                            <span>
                              {stats.done}/{stats.total} tasks
                            </span>
                            <span>{stats.pct}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[var(--panel)] overflow-hidden">
                            <div
                              className="h-full bg-[#8876ef]"
                              style={{ width: `${stats.pct}%` }}
                            />
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-[var(--line)] text-[10px] uppercase tracking-wider text-[var(--dim)]">
                <th className="py-3 px-4">Project</th>
                <th className="py-3 px-3">Associated Goal</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Priority</th>
                <th className="py-3 px-3">Deadline</th>
                <th className="py-3 px-4 text-right">Tasks</th>
              </tr>
            </thead>
            <tbody>
              {filteredProjects.map((proj) => {
                const stats = getProjectTaskStats(proj.id);
                return (
                  <tr
                    key={proj.id}
                    onClick={() => setSelectedProjectId(proj.id)}
                    className="border-b border-[var(--line)] last:border-0 hover:bg-[var(--panel-2)] cursor-pointer"
                  >
                    <td className="py-3 px-4 font-medium">{proj.name}</td>
                    <td className="py-3 px-3 text-[var(--muted)]">
                      {proj.goal_id ? goalMap.get(proj.goal_id) ?? "—" : "Standalone"}
                    </td>
                    <td className="py-3 px-3 capitalize">
                      {proj.status.replace("_", " ")}
                    </td>
                    <td className="py-3 px-3 capitalize">{proj.priority}</td>
                    <td className="py-3 px-3 text-[var(--muted)]">
                      {proj.deadline ?? "—"}
                    </td>
                    <td className="py-3 px-4 text-right text-[#b4a7ff]">
                      {stats.done}/{stats.total} ({stats.pct}%)
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 shadow-2xl my-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[18px] font-medium">
                {editingProject ? "Edit project" : "New project"}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1 text-[var(--muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProject} className="space-y-4">
              {error && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-200">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-[11px] text-[var(--muted)] mb-1">
                  Project name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Launch Personal Portfolio v2"
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[13px]"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[var(--muted)] mb-1">
                  Associated 2027 goal (optional)
                </label>
                <select
                  value={goalId}
                  onChange={(e) => setGoalId(e.target.value)}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                >
                  <option value="">Independent project</option>
                  {data.goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as ProjectStatus)
                    }
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  >
                    <option value="planning">Planning</option>
                    <option value="active">Active</option>
                    <option value="on_hold">On hold</option>
                    <option value="completed">Completed</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as PriorityLevel)
                    }
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Start date
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Deadline
                  </label>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[var(--muted)] mb-1">
                  Description &amp; notes
                </label>
                <textarea
                  rows={3}
                  value={description || notes}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setNotes(e.target.value);
                  }}
                  placeholder="Scope, deliverables, and notes..."
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
                />
              </div>

              <div className="pt-3 border-t border-[var(--line)] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-lg border border-[var(--line)] px-4 py-2 text-[12px] text-[var(--muted)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#8976da] bg-[#8170d4] px-4 py-2 text-[12px] font-medium text-white cursor-pointer"
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingProject ? "Save project" : "Create project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Project Detail Drawer */}
      {selectedProject && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/60 backdrop-blur-xs">
          <aside className="w-full max-w-xl h-full bg-[var(--panel)] border-l border-[var(--line)] p-6 overflow-y-auto flex flex-col gap-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[#b4a7ff] mb-1">
                  {selectedProject.status.replace("_", " ")} ·{" "}
                  {selectedProject.priority} priority
                </div>
                <h2 className="text-[20px] font-medium m-0">
                  {selectedProject.name}
                </h2>
                {selectedProject.goal_id && (
                  <p className="text-[11px] text-[var(--muted)] m-0 mt-1">
                    Linked Goal: {goalMap.get(selectedProject.goal_id)}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const p = selectedProject;
                    setSelectedProjectId(null);
                    openEditor(p);
                  }}
                  className="p-1.5 rounded border border-[var(--line)] text-[var(--muted)] cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedProjectId(null)}
                  className="p-1.5 text-[var(--muted)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {selectedProject.description && (
              <p className="text-[12px] text-[var(--muted)] leading-relaxed m-0">
                {selectedProject.description}
              </p>
            )}

            {/* Project Tasks */}
            <section className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 space-y-3">
              <h3 className="text-[13px] font-medium m-0">Project tasks</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Add a task to this project..."
                  className="flex-1 rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                />
                <button
                  type="button"
                  disabled={isPending || !newTaskTitle.trim()}
                  onClick={() => {
                    const title = newTaskTitle.trim();
                    if (!title) return;
                    startTransition(async () => {
                      await upsertTaskAction({
                        title,
                        projectId: selectedProject.id,
                        goalId: selectedProject.goal_id,
                        priority: selectedProject.priority,
                        status: "todo",
                        tags: [],
                        isTopPriority: false,
                      });
                      setNewTaskTitle("");
                    });
                  }}
                  className="rounded-md bg-[#8170d4] px-3 py-1.5 text-[11px] font-medium text-white cursor-pointer"
                >
                  Add
                </button>
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {getProjectTaskStats(selectedProject.id).tasks.map((t) => {
                  const done = t.status === "completed";
                  return (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                    >
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => {
                            await quickUpdateTaskStatusAction(
                              t.id,
                              done ? "todo" : "completed"
                            );
                          })
                        }
                        className="flex items-center gap-2 text-left cursor-pointer"
                      >
                        {done ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Circle className="h-3.5 w-3.5 text-[var(--muted)]" />
                        )}
                        <span
                          className={
                            done ? "line-through text-[var(--dim)]" : ""
                          }
                        >
                          {t.title}
                        </span>
                      </button>
                      <span className="text-[10px] uppercase text-[#b4a7ff]">
                        {t.priority}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Related Goal Milestones */}
            {selectedProject.goal_id && (
              <section className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 space-y-2">
                <h3 className="text-[13px] font-medium m-0">
                  Associated goal milestones
                </h3>
                {data.milestones.filter(
                  (m) => m.goal_id === selectedProject.goal_id
                ).length === 0 ? (
                  <p className="text-[11px] text-[var(--muted)] m-0">
                    No milestones defined on the parent goal yet.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-[12px]">
                    {data.milestones
                      .filter((m) => m.goal_id === selectedProject.goal_id)
                      .map((m) => (
                        <li
                          key={m.id}
                          className="flex items-center justify-between rounded border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5"
                        >
                          <span>{m.title}</span>
                          <span className="text-[10px] capitalize text-[var(--muted)]">
                            {m.status.replace("_", " ")}
                          </span>
                        </li>
                      ))}
                  </ul>
                )}
              </section>
            )}

            {/* Project Resources */}
            <section className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 space-y-3">
              <h3 className="text-[13px] font-medium m-0">Project resources</h3>
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={resTitle}
                  onChange={(e) => setResTitle(e.target.value)}
                  placeholder="Resource title"
                  className="rounded border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                />
                <input
                  type="url"
                  value={resUrl}
                  onChange={(e) => setResUrl(e.target.value)}
                  placeholder="https://... (optional)"
                  className="rounded border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                />
                <div className="flex gap-1.5">
                  <select
                    value={resType}
                    onChange={(e) => setResType(e.target.value as ResourceType)}
                    className="flex-1 rounded border border-[var(--line)] bg-[var(--panel)] px-2 py-1.5 text-[11px]"
                  >
                    <option value="documentation">Docs</option>
                    <option value="article">Article</option>
                    <option value="video">Video</option>
                    <option value="course">Course</option>
                    <option value="website">Website</option>
                    <option value="note">Note</option>
                  </select>
                  <button
                    type="button"
                    disabled={isPending || !resTitle.trim()}
                    onClick={() => {
                      startTransition(async () => {
                        const res = await addProjectResourceAction({
                          projectId: selectedProject.id,
                          goalId: selectedProject.goal_id,
                          title: resTitle,
                          url: resUrl,
                          resourceType: resType,
                        });
                        if (res.ok) {
                          setResTitle("");
                          setResUrl("");
                        }
                      });
                    }}
                    className="rounded bg-[#8170d4] px-2.5 py-1.5 text-[11px] text-white cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {data.resources
                  .filter((r) => r.project_id === selectedProject.id)
                  .map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                    >
                      <span className="truncate">{r.title}</span>
                      {r.url ? (
                        <a
                          href={r.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-[#b4a7ff]"
                        >
                          Open <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-[10px] text-[var(--dim)]">
                          {r.resource_type}
                        </span>
                      )}
                    </div>
                  ))}
              </div>
            </section>

            {/* Footer */}
            <div className="mt-auto pt-4 border-t border-[var(--line)] flex items-center justify-between">
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await updateProjectStatusAction(
                      selectedProject.id,
                      selectedProject.status === "archived"
                        ? "active"
                        : "archived"
                    );
                    setSelectedProjectId(null);
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 py-1.5 text-[12px] text-[var(--muted)] cursor-pointer"
              >
                <Archive className="h-3.5 w-3.5" />
                {selectedProject.status === "archived" ? "Restore" : "Archive"}
              </button>

              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await deleteProjectAction(selectedProject.id);
                    setSelectedProjectId(null);
                  })
                }
                className="inline-flex items-center gap-1 text-[12px] text-red-400 hover:underline cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete project
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
