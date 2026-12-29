"use client";

import { useMemo, useState, useTransition } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Loader2,
  Plus,
  Star,
} from "lucide-react";
import { addDaysIso, formatShortDateLabel, formatWeekdayShort } from "@/lib/domain/dates";
import { isHabitScheduledOnDate } from "@/lib/domain/habits";
import {
  moveUnfinishedTasksAction,
  quickUpdateTaskStatusAction,
  saveDailyPlanNoteAction,
  scheduleOrRescheduleTaskAction,
} from "@/lib/actions/tasks";
import { toggleHabitLogAction } from "@/lib/actions/habits";
import type { PlannerWorkspaceData } from "@/lib/data/planner";
import type { Task } from "@/types/database";

type DailyPlannerTabProps = {
  data: PlannerWorkspaceData;
  selectedDate: string;
  onChangeDate: (iso: string) => void;
  onNewTaskForDate: (iso: string) => void;
  onEditTask: (task: Task) => void;
};

export function DailyPlannerTab({
  data,
  selectedDate,
  onChangeDate,
  onNewTaskForDate,
  onEditTask,
}: DailyPlannerTabProps) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [moveTargetDate, setMoveTargetDate] = useState(
    addDaysIso(selectedDate, 1)
  );

  const dayNote = data.dailyNotesByDate[selectedDate] ?? {};
  const [notes, setNotes] = useState(dayNote.notes ?? "");
  const [accomplished, setAccomplished] = useState(dayNote.accomplished ?? "");
  const [tomorrow, setTomorrow] = useState(dayNote.tomorrow ?? "");

  // Sync local note inputs when date changes
  const [trackedDate, setTrackedDate] = useState(selectedDate);
  if (trackedDate !== selectedDate) {
    setTrackedDate(selectedDate);
    const nextNote = data.dailyNotesByDate[selectedDate] ?? {};
    setNotes(nextNote.notes ?? "");
    setAccomplished(nextNote.accomplished ?? "");
    setTomorrow(nextNote.tomorrow ?? "");
    setMoveTargetDate(addDaysIso(selectedDate, 1));
  }

  const scheduledTasks = useMemo(
    () =>
      data.tasks.filter(
        (t) => t.scheduled_date === selectedDate && t.status !== "cancelled"
      ),
    [data.tasks, selectedDate]
  );

  const topPriorities = useMemo(
    () => scheduledTasks.filter((t) => t.is_top_priority).slice(0, 3),
    [scheduledTasks]
  );

  const unfinishedScheduled = useMemo(
    () => scheduledTasks.filter((t) => t.status !== "completed"),
    [scheduledTasks]
  );

  const completedScheduled = useMemo(
    () => scheduledTasks.filter((t) => t.status === "completed"),
    [scheduledTasks]
  );

  const unscheduledPool = useMemo(
    () =>
      data.tasks.filter(
        (t) =>
          !t.scheduled_date &&
          t.status !== "completed" &&
          t.status !== "cancelled"
      ),
    [data.tasks]
  );

  // Hourly time-blocking slots based on user's working hours
  const workStartHour = Number(
    (data.profile?.work_start_time ?? "08:00").slice(0, 2)
  );
  const workEndHour = Number(
    (data.profile?.work_end_time ?? "17:00").slice(0, 2)
  );
  const timeSlots = useMemo(() => {
    const start = Number.isFinite(workStartHour) ? workStartHour : 8;
    const end =
      Number.isFinite(workEndHour) && workEndHour > start ? workEndHour : 17;
    const hours: string[] = [];
    for (let h = start; h <= end; h++) {
      hours.push(`${String(h).padStart(2, "0")}:00`);
    }
    return hours;
  }, [workStartHour, workEndHour]);

  const totalEstimatedMinutes = useMemo(
    () =>
      scheduledTasks.reduce(
        (sum, t) => sum + Number(t.estimated_minutes ?? 30),
        0
      ),
    [scheduledTasks]
  );
  const workdayCapacityMinutes = Math.max(60, (timeSlots.length - 1) * 60);

  // Habits scheduled on selectedDate
  const scheduledHabits = useMemo(
    () =>
      data.habits.filter((h) => isHabitScheduledOnDate(h, selectedDate)),
    [data.habits, selectedDate]
  );

  const completedHabitIds = useMemo(() => {
    const set = new Set<string>();
    for (const log of data.habitLogs) {
      if (log.log_date === selectedDate && log.completed) {
        set.add(log.habit_id);
      }
    }
    return set;
  }, [data.habitLogs, selectedDate]);

  function handleDropOnSlot(e: React.DragEvent, startHour: string | null) {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("text/task-id");
    if (!taskId) return;

    const endHour = startHour
      ? `${String(Math.min(23, Number(startHour.slice(0, 2)) + 1)).padStart(
          2,
          "0"
        )}:00`
      : null;

    startTransition(async () => {
      const res = await scheduleOrRescheduleTaskAction({
        taskId,
        scheduledDate: selectedDate,
        scheduledStartTime: startHour,
        scheduledEndTime: endHour,
      });
      if (!res.ok) setFeedback(res.error ?? null);
    });
  }

  function handleMoveUnfinished() {
    setFeedback(null);
    startTransition(async () => {
      const res = await moveUnfinishedTasksAction(selectedDate, moveTargetDate);
      if (!res.ok) {
        setFeedback(res.error ?? "Could not move tasks");
        return;
      }
      setFeedback(
        res.movedCount
          ? `Moved ${res.movedCount} unfinished task(s) to ${moveTargetDate} (history preserved).`
          : "No unfinished tasks to move."
      );
    });
  }

  function handleSaveNotes(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await saveDailyPlanNoteAction({
        planDate: selectedDate,
        notes,
        accomplished,
        tomorrow,
      });
      setFeedback(
        res.ok
          ? "Daily notes and reflection saved."
          : res.error ?? "Unable to save notes."
      );
    });
  }

  return (
    <div className="space-y-5">
      {/* Date Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--panel)] px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeDate(addDaysIso(selectedDate, -1))}
            aria-label="Previous day"
            className="p-1.5 rounded-md border border-[var(--line)] hover:bg-[var(--bg)] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onChangeDate(data.todayIso)}
            className="rounded-md border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-medium cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => onChangeDate(addDaysIso(selectedDate, 1))}
            aria-label="Next day"
            className="p-1.5 rounded-md border border-[var(--line)] hover:bg-[var(--bg)] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && onChangeDate(e.target.value)}
            className="rounded-md border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-[12px]"
          />
          <span className="text-[13px] font-medium ml-1">
            {formatWeekdayShort(selectedDate)}, {formatShortDateLabel(selectedDate)}
          </span>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-[var(--muted)]">
          <span>
            Planned load:{" "}
            <strong
              className={
                totalEstimatedMinutes > workdayCapacityMinutes
                  ? "text-amber-300"
                  : "text-[var(--text)]"
              }
            >
              {Math.round((totalEstimatedMinutes / 60) * 10) / 10}h
            </strong>{" "}
            / {Math.round(workdayCapacityMinutes / 60)}h capacity
          </span>
          <button
            type="button"
            onClick={() => onNewTaskForDate(selectedDate)}
            className="inline-flex items-center gap-1 rounded-md border border-[#8976da] bg-[#8170d4] px-3 py-1.5 text-[11px] font-medium text-white cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add task
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-[#8976da]/40 bg-[#8170d4]/15 px-3.5 py-2 text-[12px] text-[#d5ccff]">
          {feedback}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left & Center Column (8 cols): Top 3 Priorities + Time-blocking + Scheduled */}
        <div className="lg:col-span-8 space-y-4">
          {/* Top 3 Priorities */}
          <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[14px] font-medium m-0">
                  Top 3 Priorities ({topPriorities.length}/3)
                </h3>
                <p className="text-[11px] text-[var(--muted)] m-0">
                  Star up to three scheduled tasks that define a successful day.
                </p>
              </div>
            </div>

            {topPriorities.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--line)] p-3.5 text-[12px] text-[var(--muted)]">
                No top priorities starred for this date yet. Click the star icon on any task below to promote it.
              </div>
            ) : (
              <div className="space-y-2">
                {topPriorities.map((task) => {
                  const done = task.status === "completed";
                  return (
                    <div
                      key={task.id}
                      className="flex items-center justify-between rounded-lg border border-[#8976da]/40 bg-[#8170d4]/10 px-3 py-2.5 text-[12px]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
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
                          className="cursor-pointer"
                        >
                          {done ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          ) : (
                            <Circle className="h-4 w-4 text-[#b4a7ff]" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          className={`text-left font-medium truncate cursor-pointer ${
                            done ? "line-through text-[var(--dim)]" : ""
                          }`}
                        >
                          {task.title}
                        </button>
                      </div>
                      <button
                        type="button"
                        title="Unpin from top 3"
                        onClick={() =>
                          startTransition(async () => {
                            await scheduleOrRescheduleTaskAction({
                              taskId: task.id,
                              scheduledDate: selectedDate,
                              isTopPriority: false,
                            });
                          })
                        }
                        className="text-amber-300 cursor-pointer"
                      >
                        <Star className="h-3.5 w-3.5 fill-current" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Scheduled Tasks & Move Unfinished */}
          <section
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => handleDropOnSlot(e, null)}
            className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-medium m-0">
                  Scheduled tasks ({unfinishedScheduled.length} open ·{" "}
                  {completedScheduled.length} done)
                </h3>
                <p className="text-[11px] text-[var(--muted)] m-0">
                  Drag unscheduled tasks here or onto a specific time block below.
                </p>
              </div>

              {unfinishedScheduled.length > 0 && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <input
                    type="date"
                    value={moveTargetDate}
                    onChange={(e) => setMoveTargetDate(e.target.value)}
                    className="rounded border border-[var(--line)] bg-[var(--bg)] px-2 py-1 text-[11px]"
                  />
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleMoveUnfinished}
                    className="inline-flex items-center gap-1 rounded border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 hover:border-[#8976da] cursor-pointer"
                  >
                    Move unfinished <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>

            {scheduledTasks.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--line)] p-5 text-center text-[12px] text-[var(--muted)]">
                Nothing scheduled for this day yet. Drag tasks from your unscheduled list or click &ldquo;Add task&rdquo;.
              </div>
            ) : (
              <div className="space-y-2">
                {scheduledTasks.map((task) => {
                  const done = task.status === "completed";
                  return (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={(e) =>
                        e.dataTransfer.setData("text/task-id", task.id)
                      }
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[12px]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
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
                          className={`text-left truncate cursor-pointer ${
                            done ? "line-through text-[var(--dim)]" : ""
                          }`}
                        >
                          {task.title}
                        </button>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 text-[10px] text-[var(--muted)]">
                        {task.scheduled_start_time && (
                          <span className="inline-flex items-center gap-1 rounded bg-[var(--panel)] px-1.5 py-0.5 text-[#c5baff]">
                            <Clock className="h-3 w-3" />
                            {task.scheduled_start_time.slice(0, 5)}
                          </span>
                        )}
                        {task.rescheduled_count > 0 && (
                          <span
                            title="Times moved from an earlier date"
                            className="rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-200"
                          >
                            Moved {task.rescheduled_count}×
                          </span>
                        )}
                        <button
                          type="button"
                          title={
                            task.is_top_priority
                              ? "Unstar priority"
                              : "Promote to Top 3"
                          }
                          onClick={() =>
                            startTransition(async () => {
                              const res = await scheduleOrRescheduleTaskAction({
                                taskId: task.id,
                                scheduledDate: selectedDate,
                                isTopPriority: !task.is_top_priority,
                              });
                              if (!res.ok) setFeedback(res.error ?? null);
                            })
                          }
                          className={`cursor-pointer ${
                            task.is_top_priority
                              ? "text-amber-300"
                              : "text-[var(--dim)] hover:text-amber-200"
                          }`}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              task.is_top_priority ? "fill-current" : ""
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Simple Time-Blocking Grid */}
          <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-2.5">
            <div>
              <h3 className="text-[14px] font-medium m-0">Time-blocking</h3>
              <p className="text-[11px] text-[var(--muted)] m-0">
                Drop any task onto an hour slot ({timeSlots[0]} –{" "}
                {timeSlots[timeSlots.length - 1]}) to reserve focus time.
              </p>
            </div>

            <div className="divide-y divide-[var(--line)] border border-[var(--line)] rounded-lg overflow-hidden">
              {timeSlots.map((slotHour) => {
                const prefix = slotHour.slice(0, 2);
                const slotTasks = scheduledTasks.filter(
                  (t) => t.scheduled_start_time?.slice(0, 2) === prefix
                );
                return (
                  <div
                    key={slotHour}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => handleDropOnSlot(e, slotHour)}
                    className="flex items-start gap-3 bg-[var(--bg)] px-3 py-2 min-h-[42px] hover:bg-[var(--panel-2)] transition"
                  >
                    <span className="w-12 text-[11px] font-mono text-[var(--dim)] pt-0.5 shrink-0">
                      {slotHour}
                    </span>
                    <div className="flex-1 flex flex-wrap gap-1.5">
                      {slotTasks.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData("text/task-id", t.id)
                          }
                          onClick={() => onEditTask(t)}
                          className="rounded-md border border-[#8976da]/50 bg-[#8170d4]/20 px-2.5 py-1 text-[11px] text-left cursor-pointer"
                        >
                          {t.title}
                          {t.estimated_minutes
                            ? ` (${t.estimated_minutes}m)`
                            : ""}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column (4 cols): Unscheduled Pool + Habit Checklist + Daily Reflection */}
        <div className="lg:col-span-4 space-y-4">
          {/* Unscheduled Pool */}
          <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3">
            <div>
              <h3 className="text-[14px] font-medium m-0">
                Unscheduled tasks ({unscheduledPool.length})
              </h3>
              <p className="text-[11px] text-[var(--muted)] m-0">
                Drag onto your day or click + to schedule.
              </p>
            </div>

            {unscheduledPool.length === 0 ? (
              <p className="text-[11px] text-[var(--muted)] m-0">
                No unscheduled backlog tasks.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {unscheduledPool.slice(0, 20).map((task) => (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={(e) =>
                      e.dataTransfer.setData("text/task-id", task.id)
                    }
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px] cursor-grab"
                  >
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="text-left truncate flex-1 cursor-pointer"
                    >
                      {task.title}
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          await scheduleOrRescheduleTaskAction({
                            taskId: task.id,
                            scheduledDate: selectedDate,
                          });
                        })
                      }
                      className="rounded border border-[#8976da]/40 bg-[#8170d4]/15 px-2 py-0.5 text-[10px] text-[#c5baff] shrink-0 cursor-pointer"
                    >
                      + Plan
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Daily Habit Checklist */}
          <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-medium m-0">Habit checklist</h3>
              <span className="text-[11px] text-[#b4a7ff]">
                {
                  scheduledHabits.filter((h) => completedHabitIds.has(h.id))
                    .length
                }
                /{scheduledHabits.length}
              </span>
            </div>

            {scheduledHabits.length === 0 ? (
              <p className="text-[11px] text-[var(--muted)] m-0">
                No active habits scheduled for this day.
              </p>
            ) : (
              <div className="space-y-1.5">
                {scheduledHabits.map((habit) => {
                  const checked = completedHabitIds.has(habit.id);
                  return (
                    <button
                      key={habit.id}
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          await toggleHabitLogAction({
                            habitId: habit.id,
                            logDate: selectedDate,
                            completed: !checked,
                          });
                        })
                      }
                      className="w-full flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[12px] cursor-pointer"
                    >
                      <span
                        className={
                          checked ? "line-through text-[var(--dim)]" : ""
                        }
                      >
                        {habit.name}
                      </span>
                      {checked ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Circle className="h-4 w-4 text-[var(--muted)]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Daily Notes & Reflection */}
          <form
            onSubmit={handleSaveNotes}
            className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3"
          >
            <div>
              <h3 className="text-[14px] font-medium m-0">
                Daily notes &amp; reflection
              </h3>
              <p className="text-[11px] text-[var(--muted)] m-0">
                Synced with your private journal for {selectedDate}.
              </p>
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-wider text-[var(--muted)] mb-1">
                Scratchpad / Daily notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Key thoughts or context for today..."
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2 text-[12px]"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-wider text-[var(--muted)] mb-1">
                What did I accomplish?
              </label>
              <textarea
                rows={2}
                value={accomplished}
                onChange={(e) => setAccomplished(e.target.value)}
                placeholder="Even small wins count..."
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2 text-[12px]"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-wider text-[var(--muted)] mb-1">
                What matters most tomorrow?
              </label>
              <input
                type="text"
                value={tomorrow}
                onChange={(e) => setTomorrow(e.target.value)}
                placeholder="Set tomorrow up cleanly..."
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-[12px]"
              />
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#8976da] bg-[#8170d4]/20 py-2 text-[12px] font-medium text-[#c5baff] hover:bg-[#8170d4]/30 cursor-pointer"
            >
              {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save daily notes
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
