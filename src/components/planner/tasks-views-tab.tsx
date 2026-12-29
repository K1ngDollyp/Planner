"use client";

import { useMemo, useState, useTransition } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Plus,
  Repeat,
  Search,
  Trash2,
} from "lucide-react";
import { getMonthCalendarDates, parseIsoDate } from "@/lib/domain/dates";
import {
  bulkTasksAction,
  quickUpdateTaskStatusAction,
  toggleSubtaskAction,
} from "@/lib/actions/tasks";
import type { PlannerWorkspaceData } from "@/lib/data/planner";
import type { Task, TaskStatus } from "@/types/database";

type SubView = "list" | "kanban" | "calendar";

const STATUS_COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: "backlog", label: "Backlog" },
  { id: "todo", label: "To do" },
  { id: "in_progress", label: "In progress" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

const PRIORITY_WEIGHT: Record<string, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

type TasksViewsTabProps = {
  data: PlannerWorkspaceData;
  subView: SubView;
  onEditTask: (task: Task) => void;
  onNewTaskForDate: (iso: string | null) => void;
};

export function TasksViewsTab({
  data,
  subView,
  onEditTask,
  onNewTaskForDate,
}: TasksViewsTabProps) {
  const [isPending, startTransition] = useTransition();

  // Filters & Sorting
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [goalFilter, setGoalFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"created" | "due" | "priority">("priority");

  // Bulk Selection
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDate, setBulkDate] = useState(data.todayIso);

  // Calendar Month State
  const initialDt = parseIsoDate(data.todayIso);
  const [calYear, setCalYear] = useState(initialDt.getUTCFullYear());
  const [calMonth, setCalMonth] = useState(initialDt.getUTCMonth() + 1);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const t of data.tasks) {
      for (const tag of t.tags ?? []) set.add(tag);
    }
    return Array.from(set).sort();
  }, [data.tasks]);

  const goalMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of data.goals) map.set(g.id, g.title);
    return map;
  }, [data.goals]);

  const filteredTasks = useMemo(() => {
    const list = data.tasks.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (goalFilter !== "all" && t.goal_id !== goalFilter) return false;
      if (tagFilter !== "all" && !(t.tags ?? []).includes(tagFilter)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const inTitle = t.title.toLowerCase().includes(q);
        const inDesc = (t.description ?? "").toLowerCase().includes(q);
        if (!inTitle && !inDesc) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "priority") {
        return (
          (PRIORITY_WEIGHT[b.priority] ?? 0) -
          (PRIORITY_WEIGHT[a.priority] ?? 0)
        );
      }
      if (sortBy === "due") {
        const da = a.due_date ?? "9999-12-31";
        const db = b.due_date ?? "9999-12-31";
        return da.localeCompare(db);
      }
      return b.created_at.localeCompare(a.created_at);
    });

    return list;
  }, [
    data.tasks,
    statusFilter,
    priorityFilter,
    goalFilter,
    tagFilter,
    search,
    sortBy,
  ]);

  function toggleSelectTask(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleKanbanDrop(e: React.DragEvent, targetStatus: TaskStatus) {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("text/task-id");
    if (!taskId) return;
    startTransition(async () => {
      await quickUpdateTaskStatusAction(taskId, targetStatus);
    });
  }

  const calendarCells = useMemo(
    () =>
      getMonthCalendarDates(calYear, calMonth, data.profile?.week_start ?? 1),
    [calYear, calMonth, data.profile?.week_start]
  );

  const monthTitle = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(calYear, calMonth - 1, 1)));

  return (
    <div className="space-y-4">
      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[var(--dim)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="rounded-md border border-[var(--line)] bg-[var(--bg)] pl-8 pr-2.5 py-1.5 text-[11px] w-44"
            />
          </div>

          {subView === "list" && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-[11px]"
            >
              <option value="all">All statuses</option>
              {STATUS_COLUMNS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          )}

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-md border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-[11px]"
          >
            <option value="all">All priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={goalFilter}
            onChange={(e) => setGoalFilter(e.target.value)}
            className="rounded-md border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-[11px] max-w-[160px]"
          >
            <option value="all">All goals</option>
            {data.goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>

          {allTags.length > 0 && (
            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="rounded-md border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-[11px]"
            >
              <option value="all">All tags</option>
              {allTags.map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "created" | "due" | "priority")
            }
            className="rounded-md border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-[11px]"
          >
            <option value="priority">Sort: Priority</option>
            <option value="due">Sort: Due date</option>
            <option value="created">Sort: Newest</option>
          </select>

          <button
            type="button"
            onClick={() => onNewTaskForDate(null)}
            className="inline-flex items-center gap-1 rounded-md border border-[#8976da] bg-[#8170d4] px-3 py-1.5 text-[11px] font-medium text-white cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> New task
          </button>
        </div>
      </div>

      {/* Bulk Action Bar (List View) */}
      {subView === "list" && selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#8976da] bg-[#8170d4]/15 px-4 py-2.5 text-[12px]">
          <span>
            <strong>{selectedIds.length}</strong> task(s) selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  await bulkTasksAction({
                    taskIds: selectedIds,
                    operation: "complete",
                  });
                  setSelectedIds([]);
                })
              }
              className="rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white cursor-pointer"
            >
              Mark completed
            </button>

            <div className="flex items-center gap-1">
              <input
                type="date"
                value={bulkDate}
                onChange={(e) => setBulkDate(e.target.value)}
                className="rounded border border-[var(--line)] bg-[var(--bg)] px-2 py-1 text-[11px]"
              />
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await bulkTasksAction({
                      taskIds: selectedIds,
                      operation: "reschedule",
                      scheduledDate: bulkDate,
                    });
                    setSelectedIds([]);
                  })
                }
                className="rounded-md border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-[11px] cursor-pointer"
              >
                Schedule
              </button>
            </div>

            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  await bulkTasksAction({
                    taskIds: selectedIds,
                    operation: "delete",
                  });
                  setSelectedIds([]);
                })
              }
              className="inline-flex items-center gap-1 rounded-md bg-red-600/80 px-2.5 py-1 text-[11px] text-white cursor-pointer"
            >
              <Trash2 className="h-3 w-3" /> Delete
            </button>

            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-[11px] text-[var(--muted)] ml-1 cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* VIEW 1: LIST VIEW */}
      {subView === "list" &&
        (filteredTasks.length === 0 ? (
          <section className="section-empty surface">
            <div className="section-empty-icon">▤</div>
            <h2>No matching tasks found.</h2>
            <p>
              Create standalone tasks or link tasks directly to your 2027 goals and milestones.
            </p>
          </section>
        ) : (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] divide-y divide-[var(--line)]">
            {filteredTasks.map((task) => {
              const done = task.status === "completed";
              const checked = selectedIds.includes(task.id);
              const subtasks = task.subtasks ?? [];

              return (
                <div key={task.id} className="p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelectTask(task.id)}
                        aria-label={`Select ${task.title}`}
                        className="h-3.5 w-3.5 accent-[#8170d4]"
                      />
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => {
                            await quickUpdateTaskStatusAction(
                              task.id,
                              done ? "todo" : "completed"
                            );
                          })
                        }
                        className="cursor-pointer shrink-0"
                      >
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <Circle className="h-4 w-4 text-[var(--muted)]" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditTask(task)}
                        className={`text-left text-[13px] font-medium truncate cursor-pointer ${
                          done ? "line-through text-[var(--dim)]" : ""
                        }`}
                      >
                        {task.title}
                      </button>

                      {task.recurrence_rule && (
                        <span
                          title={`Recurring: ${task.recurrence_rule}`}
                          className="inline-flex items-center gap-1 rounded bg-[#8170d4]/15 px-1.5 py-0.5 text-[10px] text-[#c5baff]"
                        >
                          <Repeat className="h-3 w-3" />
                          {task.recurrence_rule}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 text-[10px]">
                      {task.goal_id && (
                        <span className="hidden sm:inline rounded border border-[var(--line)] bg-[var(--bg)] px-2 py-0.5 text-[var(--muted)] max-w-[140px] truncate">
                          {goalMap.get(task.goal_id)}
                        </span>
                      )}
                      {(task.tags ?? []).slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="hidden md:inline rounded bg-[var(--bg)] px-1.5 py-0.5 text-[var(--dim)]"
                        >
                          #{tag}
                        </span>
                      ))}
                      {task.scheduled_date && (
                        <span className="text-[var(--muted)]">
                          Plan: {task.scheduled_date}
                        </span>
                      )}
                      {task.due_date && (
                        <span className="text-amber-200">
                          Due: {task.due_date}
                        </span>
                      )}
                      <span className="uppercase font-semibold text-[#b4a7ff]">
                        {task.priority}
                      </span>
                    </div>
                  </div>

                  {subtasks.length > 0 && (
                    <div className="pl-11 flex flex-wrap gap-2">
                      {subtasks.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              await toggleSubtaskAction(st.id, !st.is_completed);
                            })
                          }
                          className={`rounded border border-[var(--line)] bg-[var(--bg)] px-2 py-0.5 text-[11px] cursor-pointer ${
                            st.is_completed
                              ? "line-through text-[var(--dim)]"
                              : ""
                          }`}
                        >
                          {st.is_completed ? "✓ " : "○ "}
                          {st.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}

      {/* VIEW 2: KANBAN VIEW */}
      {subView === "kanban" && (
        <div className="grid gap-3 md:grid-cols-5 overflow-x-auto">
          {STATUS_COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleKanbanDrop(e, col.id)}
                className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3 min-h-[340px] flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between border-b border-[var(--line)] pb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                    {col.label}
                  </span>
                  <span className="rounded-full bg-[var(--bg)] px-2 py-0.5 text-[10px] text-[var(--dim)]">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-2 flex-1">
                  {colTasks.map((task) => (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={(e) =>
                        e.dataTransfer.setData("text/task-id", task.id)
                      }
                      className="rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 space-y-2 cursor-grab"
                    >
                      <button
                        type="button"
                        onClick={() => onEditTask(task)}
                        className="text-left text-[12px] font-medium leading-snug block w-full cursor-pointer"
                      >
                        {task.title}
                      </button>

                      <div className="flex items-center justify-between text-[10px] text-[var(--muted)]">
                        <span className="uppercase text-[#b4a7ff]">
                          {task.priority}
                        </span>
                        <select
                          value={task.status}
                          aria-label="Change task status"
                          onChange={(e) =>
                            startTransition(async () => {
                              await quickUpdateTaskStatusAction(
                                task.id,
                                e.target.value as TaskStatus
                              );
                            })
                          }
                          className="rounded border border-[var(--line)] bg-[var(--panel)] px-1.5 py-0.5 text-[10px]"
                        >
                          {STATUS_COLUMNS.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 3: CALENDAR VIEW */}
      {subView === "calendar" && (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-medium m-0">{monthTitle}</h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (calMonth === 1) {
                    setCalMonth(12);
                    setCalYear((y) => y - 1);
                  } else {
                    setCalMonth((m) => m - 1);
                  }
                }}
                aria-label="Previous month"
                className="p-1.5 rounded border border-[var(--line)] hover:bg-[var(--bg)] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCalYear(initialDt.getUTCFullYear());
                  setCalMonth(initialDt.getUTCMonth() + 1);
                }}
                className="rounded border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-[11px] cursor-pointer"
              >
                Current month
              </button>
              <button
                type="button"
                onClick={() => {
                  if (calMonth === 12) {
                    setCalMonth(1);
                    setCalYear((y) => y + 1);
                  } else {
                    setCalMonth((m) => m + 1);
                  }
                }}
                aria-label="Next month"
                className="p-1.5 rounded border border-[var(--line)] hover:bg-[var(--bg)] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.slice(0, 7).map((cell) => {
              const dt = parseIsoDate(cell.iso);
              const wd = new Intl.DateTimeFormat("en-US", {
                weekday: "short",
                timeZone: "UTC",
              }).format(dt);
              return (
                <div
                  key={`hdr-${cell.iso}`}
                  className="text-center text-[10px] font-semibold uppercase tracking-wider text-[var(--dim)] py-1"
                >
                  {wd}
                </div>
              );
            })}

            {calendarCells.map((cell) => {
              const dayTasks = filteredTasks.filter(
                (t) =>
                  t.scheduled_date === cell.iso || t.due_date === cell.iso
              );
              const isToday = cell.iso === data.todayIso;

              return (
                <div
                  key={cell.iso}
                  className={`min-h-[88px] rounded-lg border p-1.5 flex flex-col justify-between ${
                    isToday
                      ? "border-[#8976da] bg-[#8170d4]/10"
                      : cell.inCurrentMonth
                      ? "border-[var(--line)] bg-[var(--bg)]"
                      : "border-[var(--line)]/40 bg-[var(--bg)]/30 opacity-50"
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-medium">
                      {Number(cell.iso.slice(8, 10))}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNewTaskForDate(cell.iso)}
                      aria-label={`Add task on ${cell.iso}`}
                      className="text-[var(--dim)] hover:text-[#b4a7ff] cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  <div className="space-y-1 mt-1">
                    {dayTasks.slice(0, 3).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onEditTask(t)}
                        className={`w-full text-left truncate rounded px-1.5 py-0.5 text-[10px] cursor-pointer ${
                          t.status === "completed"
                            ? "bg-emerald-500/10 text-emerald-300 line-through"
                            : "bg-[#8170d4]/20 text-[var(--text)]"
                        }`}
                      >
                        {t.title}
                      </button>
                    ))}
                    {dayTasks.length > 3 && (
                      <div className="text-[9px] text-[var(--dim)] px-1">
                        +{dayTasks.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
