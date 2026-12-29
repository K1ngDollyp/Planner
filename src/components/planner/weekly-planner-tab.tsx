"use client";

import { useMemo, useTransition } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Plus,
  Target,
} from "lucide-react";
import {
  addDaysIso,
  formatShortDateLabel,
  formatWeekdayShort,
  getWeekDates,
} from "@/lib/domain/dates";
import {
  quickUpdateTaskStatusAction,
  scheduleOrRescheduleTaskAction,
} from "@/lib/actions/tasks";
import type { PlannerWorkspaceData } from "@/lib/data/planner";
import type { Task } from "@/types/database";

type WeeklyPlannerTabProps = {
  data: PlannerWorkspaceData;
  anchorDate: string;
  onChangeAnchorDate: (iso: string) => void;
  onOpenDayInDaily: (iso: string) => void;
  onNewTaskForDate: (iso: string) => void;
  onEditTask: (task: Task) => void;
};

export function WeeklyPlannerTab({
  data,
  anchorDate,
  onChangeAnchorDate,
  onOpenDayInDaily,
  onNewTaskForDate,
  onEditTask,
}: WeeklyPlannerTabProps) {
  const [isPending, startTransition] = useTransition();
  const weekStartPref = data.profile?.week_start ?? 1;

  const weekDates = useMemo(
    () => getWeekDates(anchorDate, weekStartPref),
    [anchorDate, weekStartPref]
  );

  const startIso = weekDates[0]!;
  const endIso = weekDates[6]!;

  const weekTasks = useMemo(
    () =>
      data.tasks.filter(
        (t) =>
          t.status !== "cancelled" &&
          t.scheduled_date &&
          t.scheduled_date >= startIso &&
          t.scheduled_date <= endIso
      ),
    [data.tasks, startIso, endIso]
  );

  const upcomingDeadlines = useMemo(
    () =>
      data.tasks.filter(
        (t) =>
          t.status !== "completed" &&
          t.status !== "cancelled" &&
          t.due_date &&
          t.due_date >= startIso &&
          t.due_date <= addDaysIso(endIso, 7)
      ),
    [data.tasks, startIso, endIso]
  );

  const goalRelatedTasks = useMemo(
    () => weekTasks.filter((t) => Boolean(t.goal_id)),
    [weekTasks]
  );

  const weeklyPriorities = useMemo(
    () =>
      weekTasks.filter(
        (t) =>
          t.is_top_priority ||
          t.priority === "critical" ||
          t.priority === "high"
      ),
    [weekTasks]
  );

  const completedCount = weekTasks.filter(
    (t) => t.status === "completed"
  ).length;
  const completionPct =
    weekTasks.length > 0
      ? Math.round((completedCount / weekTasks.length) * 100)
      : 0;

  const goalTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of data.goals) map.set(g.id, g.title);
    return map;
  }, [data.goals]);

  function handleDropOnDate(e: React.DragEvent, targetDate: string) {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("text/task-id");
    if (!taskId) return;
    startTransition(async () => {
      await scheduleOrRescheduleTaskAction({
        taskId,
        scheduledDate: targetDate,
      });
    });
  }

  return (
    <div className="space-y-5">
      {/* Week Header & Completion Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--line)] bg-[var(--panel)] px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeAnchorDate(addDaysIso(anchorDate, -7))}
            aria-label="Previous week"
            className="p-1.5 rounded-md border border-[var(--line)] hover:bg-[var(--bg)] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onChangeAnchorDate(data.todayIso)}
            className="rounded-md border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-medium cursor-pointer"
          >
            This week
          </button>
          <button
            type="button"
            onClick={() => onChangeAnchorDate(addDaysIso(anchorDate, 7))}
            aria-label="Next week"
            className="p-1.5 rounded-md border border-[var(--line)] hover:bg-[var(--bg)] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <span className="text-[13px] font-medium ml-1">
            {formatShortDateLabel(startIso)} – {formatShortDateLabel(endIso)}
          </span>
        </div>

        <div className="flex items-center gap-3 min-w-[220px]">
          <div className="flex-1">
            <div className="flex justify-between text-[10px] text-[var(--muted)] mb-1">
              <span>Weekly execution</span>
              <strong className="text-[#b4a7ff]">
                {completedCount}/{weekTasks.length} ({completionPct}%)
              </strong>
            </div>
            <div className="h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
              <div
                className="h-full bg-[#8876ef]"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 7-Day Columns */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
        {weekDates.map((iso) => {
          const isToday = iso === data.todayIso;
          const dayTasks = weekTasks.filter((t) => t.scheduled_date === iso);

          return (
            <div
              key={iso}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDropOnDate(e, iso)}
              className={`rounded-xl border p-3 flex flex-col justify-between min-h-[230px] ${
                isToday
                  ? "border-[#8976da] bg-[#8170d4]/10"
                  : "border-[var(--line)] bg-[var(--panel)]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between border-b border-[var(--line)] pb-2 mb-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenDayInDaily(iso)}
                    className="text-left cursor-pointer"
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                      {formatWeekdayShort(iso)}
                    </div>
                    <div className="text-[13px] font-medium">
                      {formatShortDateLabel(iso)}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onNewTaskForDate(iso)}
                    aria-label={`Add task for ${iso}`}
                    className="p-1 rounded border border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  {dayTasks.map((t) => {
                    const done = t.status === "completed";
                    return (
                      <div
                        key={t.id}
                        draggable
                        onDragStart={(e) =>
                          e.dataTransfer.setData("text/task-id", t.id)
                        }
                        className="rounded-md border border-[var(--line)] bg-[var(--bg)] p-2 text-[11px] flex items-start gap-1.5 cursor-grab"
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
                          className="mt-0.5 shrink-0 cursor-pointer"
                        >
                          {done ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 text-[var(--muted)]" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditTask(t)}
                          className={`text-left leading-tight cursor-pointer ${
                            done ? "line-through text-[var(--dim)]" : ""
                          }`}
                        >
                          {t.title}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 mt-2 border-t border-[var(--line)] text-[10px] text-[var(--dim)] flex justify-between">
                <span>
                  {dayTasks.filter((t) => t.status === "completed").length}/
                  {dayTasks.length} done
                </span>
                {isToday && <span className="text-[#b4a7ff]">Today</span>}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Summary Cards: Weekly Priorities, Goal-Linked Tasks, Upcoming Deadlines */}
      <div className="grid gap-3.5 md:grid-cols-3">
        <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-2.5">
          <h3 className="text-[13px] font-medium m-0">
            Weekly high-priority focus ({weeklyPriorities.length})
          </h3>
          {weeklyPriorities.length === 0 ? (
            <p className="text-[11px] text-[var(--muted)] m-0">
              No high or critical tasks scheduled this week.
            </p>
          ) : (
            <ul className="space-y-1.5 text-[12px]">
              {weeklyPriorities.slice(0, 6).map((t) => (
                <li
                  key={t.id}
                  onClick={() => onEditTask(t)}
                  className="flex items-center justify-between rounded-md border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 cursor-pointer"
                >
                  <span className="truncate">{t.title}</span>
                  <span className="text-[10px] uppercase text-[#b4a7ff] ml-2">
                    {t.priority}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-2.5">
          <h3 className="text-[13px] font-medium m-0 flex items-center gap-1.5">
            <Target className="h-3.5 w-3.5 text-[#b4a7ff]" />
            Goal-connected work ({goalRelatedTasks.length})
          </h3>
          {goalRelatedTasks.length === 0 ? (
            <p className="text-[11px] text-[var(--muted)] m-0">
              Link scheduled tasks to your 2027 goals so weekly effort compounds.
            </p>
          ) : (
            <ul className="space-y-1.5 text-[12px]">
              {goalRelatedTasks.slice(0, 6).map((t) => (
                <li
                  key={t.id}
                  onClick={() => onEditTask(t)}
                  className="rounded-md border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 cursor-pointer"
                >
                  <div className="truncate">{t.title}</div>
                  <div className="text-[10px] text-[var(--muted)] truncate">
                    Goal: {t.goal_id ? goalTitleMap.get(t.goal_id) ?? "Goal" : ""}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-2.5">
          <h3 className="text-[13px] font-medium m-0">
            Upcoming deadlines ({upcomingDeadlines.length})
          </h3>
          {upcomingDeadlines.length === 0 ? (
            <p className="text-[11px] text-[var(--muted)] m-0">
              No hard due dates within the next 14 days.
            </p>
          ) : (
            <ul className="space-y-1.5 text-[12px]">
              {upcomingDeadlines.slice(0, 6).map((t) => (
                <li
                  key={t.id}
                  onClick={() => onEditTask(t)}
                  className="flex items-center justify-between rounded-md border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 cursor-pointer"
                >
                  <span className="truncate">{t.title}</span>
                  <span className="text-[10px] text-amber-200 ml-2 shrink-0">
                    Due {t.due_date}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
