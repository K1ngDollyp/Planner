"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Circle,
  Edit3,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  deleteGoalAction,
  deleteMilestoneAction,
  recordGoalMetricAction,
  reorderMilestoneAction,
  toggleGoalArchiveAction,
  toggleMilestoneStatusAction,
  upsertGoalAction,
  upsertMilestoneAction,
} from "@/lib/actions/goals";
import type {
  Goal,
  GoalMetric,
  LifeCategory,
  Milestone,
  MilestonePeriodType,
  MilestoneStatus,
} from "@/types/database";

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

type GoalDetailDrawerProps = {
  goal: Goal;
  category?: LifeCategory;
  milestones: Milestone[];
  metrics: GoalMetric[];
  linkedTasks: Array<{
    id: string;
    milestone_id: string | null;
    title: string;
    status: string;
  }>;
  linkedProjects: Array<{
    id: string;
    name: string;
    status: string;
  }>;
  onEditGoal: (goal: Goal) => void;
  onClose: () => void;
};

export function GoalDetailDrawer({
  goal,
  category,
  milestones,
  metrics,
  linkedTasks,
  linkedProjects,
  onEditGoal,
  onClose,
}: GoalDetailDrawerProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Metric form
  const [metricValue, setMetricValue] = useState(
    String(goal.current_value ?? 0)
  );
  const [metricNote, setMetricNote] = useState("");

  // Milestone form
  const [showMsForm, setShowMsForm] = useState(false);
  const [editingMs, setEditingMs] = useState<Milestone | null>(null);
  const [msTitle, setMsTitle] = useState("");
  const [msDescription, setMsDescription] = useState("");
  const [msPeriodType, setMsPeriodType] =
    useState<MilestonePeriodType>("quarter");
  const [msQuarter, setMsQuarter] = useState(1);
  const [msMonth, setMsMonth] = useState(1);
  const [msStartDate, setMsStartDate] = useState("");
  const [msTargetDate, setMsTargetDate] = useState("");
  const [msCriteria, setMsCriteria] = useState("");
  const [msNotes, setMsNotes] = useState("");
  const [msStatus, setMsStatus] = useState<MilestoneStatus>("not_started");

  const [confirmDelete, setConfirmDelete] = useState(false);

  function openNewMilestone() {
    setEditingMs(null);
    setMsTitle("");
    setMsDescription("");
    setMsPeriodType("quarter");
    setMsQuarter(1);
    setMsMonth(1);
    setMsStartDate("");
    setMsTargetDate("");
    setMsCriteria("");
    setMsNotes("");
    setMsStatus("not_started");
    setShowMsForm(true);
  }

  function openEditMilestone(ms: Milestone) {
    setEditingMs(ms);
    setMsTitle(ms.title);
    setMsDescription(ms.description ?? "");
    setMsPeriodType(ms.period_type);
    setMsQuarter(ms.quarter ?? 1);
    setMsMonth(ms.month ?? 1);
    setMsStartDate(ms.start_date ?? "");
    setMsTargetDate(ms.target_date ?? "");
    setMsCriteria(ms.completion_criteria ?? "");
    setMsNotes(ms.notes ?? "");
    setMsStatus(ms.status);
    setShowMsForm(true);
  }

  function handleSaveMilestone(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await upsertMilestoneAction({
        id: editingMs?.id,
        goalId: goal.id,
        title: msTitle,
        description: msDescription,
        periodType: msPeriodType,
        quarter: msPeriodType === "quarter" ? msQuarter : null,
        month: msPeriodType === "month" ? msMonth : null,
        startDate: msStartDate || null,
        targetDate: msTargetDate || null,
        status: msStatus,
        completionCriteria: msCriteria,
        notes: msNotes,
      });
      if (!res.ok) {
        setError(res.error ?? "Could not save milestone");
        return;
      }
      setShowMsForm(false);
    });
  }

  function handleRecordMetric(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await recordGoalMetricAction({
        goalId: goal.id,
        recordedValue: Number(metricValue),
        note: metricNote,
      });
      if (!res.ok) {
        setError(res.error ?? "Could not record progress update");
        return;
      }
      setMetricNote("");
    });
  }

  function handleToggleBinaryComplete() {
    const nextStatus = goal.status === "completed" ? "in_progress" : "completed";
    startTransition(async () => {
      await upsertGoalAction({
        id: goal.id,
        categoryId: goal.category_id,
        title: goal.title,
        description: goal.description ?? undefined,
        motivation: goal.motivation ?? undefined,
        desiredOutcome: goal.desired_outcome ?? undefined,
        successCriteria: goal.success_criteria ?? undefined,
        goalType: goal.goal_type,
        priority: goal.priority,
        status: nextStatus,
        startDate: goal.start_date,
        targetDate: goal.target_date,
        targetValue: goal.target_value,
        currentValue: goal.current_value,
        unit: goal.unit,
        notes: goal.notes ?? undefined,
      });
    });
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/60 backdrop-blur-xs">
      <aside className="w-full max-w-xl h-full bg-[var(--panel)] border-l border-[var(--line)] p-6 overflow-y-auto flex flex-col gap-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              {category && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--bg)] px-2.5 py-0.5 text-[10px]">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: category.color }}
                  />
                  {category.name}
                </span>
              )}
              <span className="rounded-full border border-[var(--line)] bg-[var(--bg)] px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-[#b4a7ff]">
                {goal.priority}
              </span>
              <span className="rounded-full border border-[var(--line)] bg-[var(--bg)] px-2.5 py-0.5 text-[10px] capitalize text-[var(--muted)]">
                {goal.status.replace("_", " ")}
              </span>
            </div>
            <h2 className="text-[20px] font-medium">{goal.title}</h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onEditGoal(goal)}
              title="Edit goal"
              className="p-1.5 rounded-md border border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-1.5 rounded-md text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-200">
            {error}
          </div>
        )}

        {/* Calculated Progress Box */}
        <section className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-[var(--muted)]">
              Calculated progress ({goal.goal_type})
            </span>
            <strong className="text-[16px] text-[#b4a7ff]">
              {Math.round(Number(goal.progress ?? 0))}%
            </strong>
          </div>
          <div className="h-2 w-full rounded-full bg-[var(--panel-2)] overflow-hidden">
            <div
              className="h-full bg-[#8876ef] transition-all"
              style={{ width: `${Math.min(100, Number(goal.progress ?? 0))}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[var(--muted)]">
            <span>
              {goal.goal_type === "numeric" && goal.target_value
                ? `${goal.current_value ?? 0} / ${goal.target_value} ${goal.unit ?? ""}`
                : `${milestones.filter((m) => m.status === "completed").length}/${milestones.length} milestones · ${linkedTasks.filter((t) => t.status === "completed").length}/${linkedTasks.length} tasks`}
            </span>
            <span>
              {goal.target_date ? `Target: ${goal.target_date}` : "No target date"}
            </span>
          </div>

          {goal.goal_type === "binary" && linkedTasks.length === 0 && (
            <button
              type="button"
              disabled={isPending}
              onClick={handleToggleBinaryComplete}
              className="mt-2 w-full rounded-lg border border-[#8976da] bg-[#8170d4]/20 py-2 text-[12px] font-medium text-[#c5baff] hover:bg-[#8170d4]/30 cursor-pointer"
            >
              {goal.status === "completed"
                ? "Reopen binary goal"
                : "Mark binary goal completed"}
            </button>
          )}
        </section>

        {/* Numeric / Percentage Metric Check-in */}
        {(goal.goal_type === "numeric" ||
          (goal.goal_type === "percentage" &&
            milestones.length === 0 &&
            linkedTasks.length === 0)) && (
          <form
            onSubmit={handleRecordMetric}
            className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 space-y-3"
          >
            <div className="text-[12px] font-medium">
              Log measured progress update
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                type="number"
                step="any"
                min="0"
                required
                value={metricValue}
                onChange={(e) => setMetricValue(e.target.value)}
                placeholder={
                  goal.goal_type === "numeric"
                    ? `Current (${goal.unit ?? "value"})`
                    : "0 - 100%"
                }
                className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
              />
              <input
                type="text"
                value={metricNote}
                onChange={(e) => setMetricNote(e.target.value)}
                placeholder="Note (optional)"
                className="sm:col-span-2 rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
              />
            </div>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#8170d4] px-3 py-1.5 text-[11px] font-medium text-white cursor-pointer"
            >
              {isPending && <Loader2 className="h-3 w-3 animate-spin" />}
              Record check-in
            </button>

            {metrics.length > 0 && (
              <div className="pt-2 border-t border-[var(--line)] space-y-1 max-h-28 overflow-y-auto">
                {metrics.slice(0, 5).map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between text-[11px] text-[var(--muted)]"
                  >
                    <span>
                      <strong className="text-[var(--text)]">
                        {m.recorded_value} {goal.unit ?? ""}
                      </strong>
                      {m.note ? ` — ${m.note}` : ""}
                    </span>
                    <span>{m.recorded_at.slice(0, 10)}</span>
                  </div>
                ))}
              </div>
            )}
          </form>
        )}

        {/* Context & Motivation */}
        {(goal.motivation || goal.desired_outcome || goal.success_criteria || goal.notes) && (
          <section className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 space-y-2.5 text-[12px]">
            {goal.motivation && (
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[var(--dim)] block">
                  Why it matters
                </span>
                <p className="m-0 text-[var(--text)]">{goal.motivation}</p>
              </div>
            )}
            {goal.desired_outcome && (
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[var(--dim)] block">
                  Desired outcome
                </span>
                <p className="m-0 text-[var(--text)]">{goal.desired_outcome}</p>
              </div>
            )}
            {goal.success_criteria && (
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[var(--dim)] block">
                  Success criteria
                </span>
                <p className="m-0 text-[var(--text)]">{goal.success_criteria}</p>
              </div>
            )}
            {goal.notes && (
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[var(--dim)] block">
                  Notes
                </span>
                <p className="m-0 text-[var(--muted)]">{goal.notes}</p>
              </div>
            )}
          </section>
        )}

        {/* Milestones Section */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[14px] font-medium m-0">Milestones</h3>
              <p className="text-[11px] text-[var(--muted)] m-0">
                Quarterly, monthly, or custom checkpoints driving goal progress.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewMilestone}
              className="inline-flex items-center gap-1 rounded-md border border-[#8976da] bg-[#8170d4]/20 px-2.5 py-1.5 text-[11px] font-medium text-[#c5baff] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add milestone
            </button>
          </div>

          {showMsForm && (
            <form
              onSubmit={handleSaveMilestone}
              className="rounded-xl border border-[#8976da]/50 bg-[var(--bg)] p-4 space-y-3"
            >
              <div className="text-[12px] font-medium">
                {editingMs ? "Edit milestone" : "New milestone"}
              </div>
              <input
                type="text"
                required
                value={msTitle}
                onChange={(e) => setMsTitle(e.target.value)}
                placeholder="Milestone name *"
                className="w-full rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[12px]"
              />

              <div className="grid gap-2.5 sm:grid-cols-3">
                <select
                  value={msPeriodType}
                  onChange={(e) =>
                    setMsPeriodType(e.target.value as MilestonePeriodType)
                  }
                  className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                >
                  <option value="quarter">By Quarter</option>
                  <option value="month">By Month</option>
                  <option value="custom">Custom date range</option>
                </select>

                {msPeriodType === "quarter" && (
                  <select
                    value={msQuarter}
                    onChange={(e) => setMsQuarter(Number(e.target.value))}
                    className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                  >
                    <option value={1}>Q1 (Jan–Mar)</option>
                    <option value={2}>Q2 (Apr–Jun)</option>
                    <option value={3}>Q3 (Jul–Sep)</option>
                    <option value={4}>Q4 (Oct–Dec)</option>
                  </select>
                )}

                {msPeriodType === "month" && (
                  <select
                    value={msMonth}
                    onChange={(e) => setMsMonth(Number(e.target.value))}
                    className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                  >
                    {MONTH_NAMES.map((name, i) => (
                      <option key={name} value={i + 1}>
                        {name} 2027
                      </option>
                    ))}
                  </select>
                )}

                <select
                  value={msStatus}
                  onChange={(e) =>
                    setMsStatus(e.target.value as MilestoneStatus)
                  }
                  className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                >
                  <option value="not_started">Not started</option>
                  <option value="in_progress">In progress</option>
                  <option value="completed">Completed</option>
                  <option value="paused">Paused</option>
                </select>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="block text-[10px] text-[var(--muted)] mb-1">
                    Start date (optional)
                  </label>
                  <input
                    type="date"
                    value={msStartDate}
                    onChange={(e) => setMsStartDate(e.target.value)}
                    className="w-full rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[var(--muted)] mb-1">
                    Target date
                  </label>
                  <input
                    type="date"
                    value={msTargetDate}
                    onChange={(e) => setMsTargetDate(e.target.value)}
                    className="w-full rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                  />
                </div>
              </div>

              <input
                type="text"
                value={msCriteria}
                onChange={(e) => setMsCriteria(e.target.value)}
                placeholder="Completion criteria (optional)"
                className="w-full rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-1.5 text-[12px]"
              />

              <textarea
                rows={2}
                value={msDescription || msNotes}
                onChange={(e) => {
                  setMsDescription(e.target.value);
                  setMsNotes(e.target.value);
                }}
                placeholder="Description or notes..."
                className="w-full rounded-md border border-[var(--line)] bg-[var(--panel)] p-2 text-[12px]"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMsForm(false)}
                  className="rounded-md border border-[var(--line)] px-3 py-1 text-[11px] text-[var(--muted)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-md bg-[#8170d4] px-3 py-1 text-[11px] font-medium text-white cursor-pointer"
                >
                  Save milestone
                </button>
              </div>
            </form>
          )}

          {milestones.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--line)] p-4 text-center text-[12px] text-[var(--muted)]">
              No milestones yet. Break this annual goal into quarterly or monthly checkpoints.
            </div>
          ) : (
            <div className="space-y-2">
              {milestones.map((ms, idx) => {
                const isDone = ms.status === "completed";
                const msTasks = linkedTasks.filter(
                  (t) => t.milestone_id === ms.id
                );
                const periodBadge =
                  ms.period_type === "quarter"
                    ? `Q${ms.quarter ?? 1}`
                    : ms.period_type === "month"
                    ? MONTH_NAMES[(ms.month ?? 1) - 1]
                    : "Custom";

                return (
                  <div
                    key={ms.id}
                    className="rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => {
                            await toggleMilestoneStatusAction(
                              ms.id,
                              isDone ? "in_progress" : "completed"
                            );
                          })
                        }
                        className="mt-0.5 text-[#b4a7ff] cursor-pointer"
                        aria-label={
                          isDone ? "Mark milestone incomplete" : "Complete milestone"
                        }
                      >
                        {isDone ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <Circle className="h-4 w-4" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="rounded bg-[#8170d4]/20 px-1.5 py-0.5 text-[10px] font-medium text-[#c5baff]">
                            {periodBadge}
                          </span>
                          <span
                            className={`text-[13px] font-medium ${
                              isDone ? "line-through text-[var(--dim)]" : ""
                            }`}
                          >
                            {ms.title}
                          </span>
                        </div>
                        {ms.completion_criteria && (
                          <p className="text-[11px] text-[var(--muted)] m-0 mt-0.5">
                            Criteria: {ms.completion_criteria}
                          </p>
                        )}
                        <div className="text-[10px] text-[var(--dim)] mt-1 flex items-center gap-3">
                          {ms.target_date && <span>Due {ms.target_date}</span>}
                          <span>
                            {msTasks.filter((t) => t.status === "completed").length}/
                            {msTasks.length} linked tasks
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0 || isPending}
                        onClick={() =>
                          startTransition(async () => {
                            await reorderMilestoneAction(ms.id, "up");
                          })
                        }
                        aria-label="Move milestone up"
                        className="p-1 text-[var(--dim)] hover:text-[var(--text)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === milestones.length - 1 || isPending}
                        onClick={() =>
                          startTransition(async () => {
                            await reorderMilestoneAction(ms.id, "down");
                          })
                        }
                        aria-label="Move milestone down"
                        className="p-1 text-[var(--dim)] hover:text-[var(--text)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditMilestone(ms)}
                        aria-label="Edit milestone"
                        className="p-1 text-[var(--dim)] hover:text-[var(--text)] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => {
                            await deleteMilestoneAction(ms.id);
                          })
                        }
                        aria-label="Delete milestone"
                        className="p-1 text-[var(--dim)] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Linked Tasks & Projects */}
        <section className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-medium m-0">
              Connected tasks ({linkedTasks.length}) &amp; projects ({linkedProjects.length})
            </h3>
            <Link
              href={`/planner?goalId=${goal.id}&new=task`}
              className="text-[11px] text-[#b4a7ff] hover:underline"
            >
              + Add task in Planner →
            </Link>
          </div>

          {linkedTasks.length > 0 ? (
            <ul className="space-y-1.5 max-h-40 overflow-y-auto">
              {linkedTasks.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between text-[12px] rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5"
                >
                  <span
                    className={
                      t.status === "completed"
                        ? "line-through text-[var(--dim)]"
                        : ""
                    }
                  >
                    {t.title}
                  </span>
                  <span className="text-[10px] capitalize text-[var(--muted)]">
                    {t.status.replace("_", " ")}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[11px] text-[var(--muted)] m-0">
              No tasks linked yet. Attach daily or weekly tasks to move this goal forward.
            </p>
          )}
        </section>

        {/* Archive & Delete Footer */}
        <div className="mt-auto pt-4 border-t border-[var(--line)] flex items-center justify-between">
          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                await toggleGoalArchiveAction(goal.id, !goal.is_archived);
                onClose();
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 py-1.5 text-[12px] text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <Archive className="h-3.5 w-3.5" />
            {goal.is_archived ? "Restore from archive" : "Archive goal"}
          </button>

          {confirmDelete ? (
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-red-300">Delete permanently?</span>
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await deleteGoalAction(goal.id);
                    onClose();
                  })
                }
                className="rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-medium text-white cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="text-[11px] text-[var(--muted)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1 text-[12px] text-red-400 hover:underline cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
