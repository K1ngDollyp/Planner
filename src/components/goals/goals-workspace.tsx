"use client";

import { useMemo, useState, useTransition } from "react";
import {
  CheckCircle2,
  Circle,
  FolderTree,
  GitBranch,
  LayoutGrid,
  List,
  Plus,
  Search,
} from "lucide-react";
import { summarizeGoalsProgress } from "@/lib/domain/progress";
import { toggleMilestoneStatusAction } from "@/lib/actions/goals";
import { GoalEditorModal } from "@/components/goals/goal-editor-modal";
import { GoalDetailDrawer } from "@/components/goals/goal-detail-drawer";
import { BlueprintsModal } from "@/components/blueprints-modal";
import type { GoalsWorkspaceData } from "@/lib/data/goals";
import type { Goal } from "@/types/database";

type ViewMode = "cards" | "list" | "categories" | "roadmap";

const PRIORITY_COLORS: Record<string, string> = {
  critical: "text-red-300 border-red-500/30 bg-red-500/10",
  high: "text-amber-200 border-amber-500/30 bg-amber-500/10",
  medium: "text-[#c5baff] border-[#8976da]/40 bg-[#8170d4]/15",
  low: "text-[var(--muted)] border-[var(--line)] bg-[var(--bg)]",
};

const STATUS_LABELS: Record<string, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  on_track: "On track",
  needs_attention: "Needs attention",
  at_risk: "At risk",
  completed: "Completed",
  paused: "Paused",
};

export function GoalsWorkspace({
  data,
  openNewOnMount = false,
}: {
  data: GoalsWorkspaceData;
  openNewOnMount?: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [showArchived, setShowArchived] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [editorOpen, setEditorOpen] = useState(openNewOnMount);
  const [blueprintsOpen, setBlueprintsOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);

  const categoryMap = useMemo(() => {
    const map = new Map<string, GoalsWorkspaceData["categories"][number]>();
    for (const c of data.categories) map.set(c.id, c);
    return map;
  }, [data.categories]);

  const summary = useMemo(
    () => summarizeGoalsProgress(data.goals),
    [data.goals]
  );

  const filteredGoals = useMemo(() => {
    return data.goals.filter((g) => {
      if (Boolean(g.is_archived) !== showArchived) return false;
      if (categoryFilter !== "all" && g.category_id !== categoryFilter) {
        return false;
      }
      if (priorityFilter !== "all" && g.priority !== priorityFilter) {
        return false;
      }
      if (statusFilter !== "all" && g.status !== statusFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = g.title.toLowerCase().includes(q);
        const matchDesc = (g.description ?? "").toLowerCase().includes(q);
        const matchWhy = (g.motivation ?? "").toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchWhy) return false;
      }
      return true;
    });
  }, [
    data.goals,
    showArchived,
    categoryFilter,
    priorityFilter,
    statusFilter,
    searchQuery,
  ]);

  const selectedGoal = useMemo(
    () => data.goals.find((g) => g.id === selectedGoalId) ?? null,
    [data.goals, selectedGoalId]
  );

  function getQuarterBucket(ms: (typeof data.milestones)[number]): 1 | 2 | 3 | 4 {
    if (ms.period_type === "quarter" && ms.quarter) {
      return Math.min(4, Math.max(1, ms.quarter)) as 1 | 2 | 3 | 4;
    }
    if (ms.period_type === "month" && ms.month) {
      return (Math.floor((ms.month - 1) / 3) + 1) as 1 | 2 | 3 | 4;
    }
    if (ms.target_date) {
      const month = Number(ms.target_date.split("-")[1] ?? 1);
      return (Math.min(4, Math.max(1, Math.floor((month - 1) / 3) + 1))) as
        | 1
        | 2
        | 3
        | 4;
    }
    return 1;
  }

  return (
    <div className="content section-content">
      {/* Page Heading */}
      <div className="section-page-heading">
        <div>
          <div className="eyebrow">
            <span className="spark">✳</span>AIM WITH PURPOSE
          </div>
          <h1>
            Goals <span>&amp; roadmaps.</span>
          </h1>
          <p className="welcome-sub">
            Convert annual ambitions into structured quarterly milestones and calculated outcomes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setBlueprintsOpen(true)}
            className="rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[11px] font-medium hover:border-[#8976da] cursor-pointer"
          >
            Templates
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingGoal(null);
              setEditorOpen(true);
            }}
            className="setup-button cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> New goal
          </button>
        </div>
      </div>

      {!data.isSupabaseConfigured && (
        <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-[12px] text-amber-200">
          Connect <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> in <code>.env.local</code> to create and persist goals.
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mb-5">
        {[
          { label: "ACTIVE GOALS", value: summary.total },
          { label: "OVERALL PROGRESS", value: `${summary.overallProgress}%` },
          { label: "ON TRACK", value: summary.inProgress },
          { label: "NEEDS ATTENTION", value: summary.needsAttention },
          { label: "COMPLETED", value: summary.completed },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3.5 py-3"
          >
            <div className="text-[9px] font-semibold tracking-wider text-[var(--dim)]">
              {stat.label}
            </div>
            <div className="text-[20px] font-medium mt-1">{stat.value}</div>
          </div>
        ))}
      </div>

      {/* View Switcher & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3 mb-5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: "cards", label: "Cards", icon: LayoutGrid },
              { id: "list", label: "List", icon: List },
              { id: "categories", label: "Categories", icon: FolderTree },
              { id: "roadmap", label: "Roadmap & Timeline", icon: GitBranch },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-medium transition cursor-pointer ${
                  viewMode === tab.id
                    ? "bg-[#8170d4]/20 text-[#c5baff] border border-[#8976da]/50"
                    : "text-[var(--muted)] hover:text-[var(--text)] border border-transparent"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className={`rounded-md px-2.5 py-1.5 text-[11px] cursor-pointer ${
              showArchived
                ? "bg-amber-500/15 text-amber-200 border border-amber-500/30"
                : "text-[var(--dim)] hover:text-[var(--text)]"
            }`}
          >
            {showArchived ? "Viewing Archive" : "Archive"}
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[var(--dim)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search goals..."
              className="rounded-md border border-[var(--line)] bg-[var(--panel)] pl-8 pr-2.5 py-1.5 text-[11px] w-40 sm:w-48"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[11px]"
          >
            <option value="all">All categories</option>
            {data.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[11px]"
          >
            <option value="all">All priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[11px]"
          >
            <option value="all">All statuses</option>
            {Object.entries(STATUS_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Empty State */}
      {filteredGoals.length === 0 ? (
        <section className="section-empty surface">
          <div className="section-empty-icon">◎</div>
          <h2>
            {showArchived
              ? "No archived goals."
              : "Your next chapter starts with one goal."}
          </h2>
          <p>
            {showArchived
              ? "Archived goals remain safely stored here out of your active focus."
              : "Give an ambition a clear outcome, a realistic date, and quarterly milestones that keep you moving."}
          </p>
          {!showArchived && (
            <button
              type="button"
              onClick={() => {
                setEditingGoal(null);
                setEditorOpen(true);
              }}
              className="empty-action cursor-pointer"
            >
              Create your first goal <span>＋</span>
            </button>
          )}
        </section>
      ) : viewMode === "cards" ? (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredGoals.map((goal) => {
            const cat = goal.category_id
              ? categoryMap.get(goal.category_id)
              : undefined;
            const goalMilestones = data.milestones.filter(
              (m) => m.goal_id === goal.id
            );
            const doneMs = goalMilestones.filter(
              (m) => m.status === "completed"
            ).length;
            const goalTasks = data.tasksSummary.filter(
              (t) => t.goal_id === goal.id
            );

            return (
              <article
                key={goal.id}
                onClick={() => setSelectedGoalId(goal.id)}
                className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 flex flex-col justify-between gap-4 hover:border-[#8976da]/60 transition cursor-pointer"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[9px] uppercase font-semibold tracking-wider ${
                        PRIORITY_COLORS[goal.priority] ?? ""
                      }`}
                    >
                      {goal.priority}
                    </span>
                    <span className="text-[10px] text-[var(--muted)]">
                      {STATUS_LABELS[goal.status] ?? goal.status}
                    </span>
                  </div>

                  <h3 className="text-[15px] font-medium leading-snug m-0">
                    {goal.title}
                  </h3>

                  {cat && (
                    <div className="inline-flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </div>
                  )}

                  {goal.motivation && (
                    <p className="text-[11px] text-[var(--muted)] line-clamp-2 m-0">
                      {goal.motivation}
                    </p>
                  )}
                </div>

                <div className="space-y-2 pt-2 border-t border-[var(--line)]">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--muted)]">
                      {goal.goal_type === "numeric" && goal.target_value
                        ? `${goal.current_value ?? 0}/${goal.target_value} ${goal.unit ?? ""}`
                        : `${doneMs}/${goalMilestones.length} milestones · ${goalTasks.length} tasks`}
                    </span>
                    <strong className="text-[#b4a7ff]">
                      {Math.round(Number(goal.progress ?? 0))}%
                    </strong>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
                    <div
                      className="h-full bg-[#8876ef]"
                      style={{
                        width: `${Math.min(100, Number(goal.progress ?? 0))}%`,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-[var(--dim)]">
                    <span className="capitalize">{goal.goal_type} goal</span>
                    <span>
                      {goal.target_date ? `Due ${goal.target_date}` : "2027"}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : viewMode === "list" ? (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-[var(--line)] text-[10px] uppercase tracking-wider text-[var(--dim)]">
                  <th className="py-3 px-4">Goal</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Priority</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Milestones</th>
                  <th className="py-3 px-3">Target Date</th>
                  <th className="py-3 px-4 text-right">Progress</th>
                </tr>
              </thead>
              <tbody>
                {filteredGoals.map((goal) => {
                  const cat = goal.category_id
                    ? categoryMap.get(goal.category_id)
                    : undefined;
                  const ms = data.milestones.filter(
                    (m) => m.goal_id === goal.id
                  );
                  return (
                    <tr
                      key={goal.id}
                      onClick={() => setSelectedGoalId(goal.id)}
                      className="border-b border-[var(--line)] last:border-0 hover:bg-[var(--panel-2)] cursor-pointer"
                    >
                      <td className="py-3 px-4 font-medium">{goal.title}</td>
                      <td className="py-3 px-3 text-[var(--muted)]">
                        {cat ? cat.name : "—"}
                      </td>
                      <td className="py-3 px-3 capitalize">{goal.priority}</td>
                      <td className="py-3 px-3">
                        {STATUS_LABELS[goal.status] ?? goal.status}
                      </td>
                      <td className="py-3 px-3 text-[var(--muted)]">
                        {ms.filter((m) => m.status === "completed").length}/
                        {ms.length}
                      </td>
                      <td className="py-3 px-3 text-[var(--muted)]">
                        {goal.target_date ?? "—"}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-[#b4a7ff]">
                        {Math.round(Number(goal.progress ?? 0))}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : viewMode === "categories" ? (
        <div className="space-y-5">
          {[
            ...data.categories.map((c) => ({
              id: c.id,
              name: c.name,
              color: c.color,
            })),
            { id: "uncategorized", name: "Uncategorized", color: "#696970" },
          ].map((group) => {
            const groupGoals = filteredGoals.filter((g) =>
              group.id === "uncategorized"
                ? !g.category_id
                : g.category_id === group.id
            );
            if (groupGoals.length === 0) return null;
            const avg = Math.round(
              groupGoals.reduce((acc, g) => acc + Number(g.progress ?? 0), 0) /
                groupGoals.length
            );

            return (
              <section
                key={group.id}
                className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: group.color }}
                    />
                    <h3 className="text-[14px] font-medium m-0">{group.name}</h3>
                    <span className="text-[11px] text-[var(--muted)]">
                      ({groupGoals.length})
                    </span>
                  </div>
                  <span className="text-[12px] font-medium text-[#b4a7ff]">
                    {avg}% avg progress
                  </span>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {groupGoals.map((goal) => (
                    <div
                      key={goal.id}
                      onClick={() => setSelectedGoalId(goal.id)}
                      className="rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3 flex items-center justify-between gap-3 hover:border-[#8976da]/60 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium truncate">
                          {goal.title}
                        </div>
                        <div className="text-[10px] text-[var(--muted)]">
                          {STATUS_LABELS[goal.status]} · {goal.priority} priority
                        </div>
                      </div>
                      <span className="text-[13px] font-semibold text-[#b4a7ff] shrink-0">
                        {Math.round(Number(goal.progress ?? 0))}%
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        /* Visual Roadmap & Annual Timeline View (Module C) */
        <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 overflow-x-auto">
          <div className="min-w-[780px] space-y-4">
            <div className="grid grid-cols-12 gap-3 border-b border-[var(--line)] pb-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--dim)]">
              <div className="col-span-4">Annual Goal</div>
              <div className="col-span-2">Q1 (Jan–Mar)</div>
              <div className="col-span-2">Q2 (Apr–Jun)</div>
              <div className="col-span-2">Q3 (Jul–Sep)</div>
              <div className="col-span-2">Q4 (Oct–Dec)</div>
            </div>

            {filteredGoals.map((goal) => {
              const goalMs = data.milestones.filter(
                (m) => m.goal_id === goal.id
              );

              return (
                <div
                  key={goal.id}
                  className="grid grid-cols-12 gap-3 items-stretch border-b border-[var(--line)] last:border-0 pb-4"
                >
                  <div
                    onClick={() => setSelectedGoalId(goal.id)}
                    className="col-span-4 rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3 flex flex-col justify-between cursor-pointer hover:border-[#8976da]"
                  >
                    <div>
                      <div className="text-[13px] font-medium">{goal.title}</div>
                      <div className="text-[10px] text-[var(--muted)] mt-1">
                        {STATUS_LABELS[goal.status]} ·{" "}
                        {goal.start_date ?? "2027-01-01"} →{" "}
                        {goal.target_date ?? "2027-12-31"}
                      </div>
                    </div>
                    <div className="mt-3">
                      <div className="flex justify-between text-[10px] mb-1">
                        <span className="text-[var(--muted)]">
                          {goalMs.length} milestones
                        </span>
                        <strong className="text-[#b4a7ff]">
                          {Math.round(Number(goal.progress ?? 0))}%
                        </strong>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--panel)] overflow-hidden">
                        <div
                          className="h-full bg-[#8876ef]"
                          style={{
                            width: `${Math.min(100, Number(goal.progress ?? 0))}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {([1, 2, 3, 4] as const).map((q) => {
                    const qMilestones = goalMs.filter(
                      (m) => getQuarterBucket(m) === q
                    );
                    return (
                      <div
                        key={q}
                        className="col-span-2 rounded-lg border border-dashed border-[var(--line)] bg-[var(--bg)]/50 p-2 space-y-1.5"
                      >
                        {qMilestones.length === 0 ? (
                          <button
                            type="button"
                            onClick={() => setSelectedGoalId(goal.id)}
                            className="w-full h-full min-h-[54px] flex items-center justify-center text-[10px] text-[var(--dim)] hover:text-[#b4a7ff] cursor-pointer"
                          >
                            + Add Q{q}
                          </button>
                        ) : (
                          qMilestones.map((ms) => {
                            const done = ms.status === "completed";
                            return (
                              <div
                                key={ms.id}
                                className="rounded-md border border-[var(--line)] bg-[var(--panel)] p-2 text-[11px] flex items-start gap-1.5"
                              >
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() =>
                                    startTransition(async () => {
                                      await toggleMilestoneStatusAction(
                                        ms.id,
                                        done ? "in_progress" : "completed"
                                      );
                                    })
                                  }
                                  className="mt-0.5 shrink-0 cursor-pointer"
                                >
                                  {done ? (
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                                  ) : (
                                    <Circle className="h-3.5 w-3.5 text-[#b4a7ff]" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedGoalId(goal.id)}
                                  className={`text-left leading-tight cursor-pointer ${
                                    done ? "line-through text-[var(--dim)]" : ""
                                  }`}
                                >
                                  {ms.title}
                                </button>
                              </div>
                            );
                          })
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {editorOpen && (
        <GoalEditorModal
          goal={editingGoal}
          categories={data.categories}
          onClose={() => {
            setEditorOpen(false);
            setEditingGoal(null);
          }}
        />
      )}

      {blueprintsOpen && (
        <BlueprintsModal
          todayIso="2027-01-01"
          onClose={() => setBlueprintsOpen(false)}
        />
      )}

      {selectedGoal && (
        <GoalDetailDrawer
          goal={selectedGoal}
          category={
            selectedGoal.category_id
              ? categoryMap.get(selectedGoal.category_id)
              : undefined
          }
          milestones={data.milestones.filter(
            (m) => m.goal_id === selectedGoal.id
          )}
          metrics={data.metrics.filter((m) => m.goal_id === selectedGoal.id)}
          linkedTasks={data.tasksSummary.filter(
            (t) => t.goal_id === selectedGoal.id
          )}
          linkedProjects={data.projectsSummary.filter(
            (p) => p.goal_id === selectedGoal.id
          )}
          onEditGoal={(goalToEdit) => {
            setSelectedGoalId(null);
            setEditingGoal(goalToEdit);
            setEditorOpen(true);
          }}
          onClose={() => setSelectedGoalId(null)}
        />
      )}
    </div>
  );
}
