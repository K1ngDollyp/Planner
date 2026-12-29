"use client";

import { useState, useTransition } from "react";
import { CheckSquare, Loader2, Plus, Square, Trash2, X } from "lucide-react";
import {
  addSubtaskAction,
  deleteSubtaskAction,
  deleteTaskAction,
  toggleSubtaskAction,
  upsertTaskAction,
} from "@/lib/actions/tasks";
import type {
  PriorityLevel,
  RecurrenceRule,
  Task,
  TaskStatus,
} from "@/types/database";

type TaskEditorModalProps = {
  task?: Task | null;
  defaultScheduledDate?: string | null;
  defaultGoalId?: string | null;
  goals: Array<{ id: string; title: string }>;
  milestones: Array<{ id: string; goal_id: string; title: string }>;
  projects: Array<{ id: string; goal_id: string | null; name: string }>;
  onClose: () => void;
};

export function TaskEditorModal({
  task,
  defaultScheduledDate,
  defaultGoalId,
  goals,
  milestones,
  projects,
  onClose,
}: TaskEditorModalProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [priority, setPriority] = useState<PriorityLevel>(
    task?.priority ?? "medium"
  );
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? "todo");
  const [goalId, setGoalId] = useState(task?.goal_id ?? defaultGoalId ?? "");
  const [milestoneId, setMilestoneId] = useState(task?.milestone_id ?? "");
  const [projectId, setProjectId] = useState(task?.project_id ?? "");
  const [dueDate, setDueDate] = useState(task?.due_date ?? "");
  const [scheduledDate, setScheduledDate] = useState(
    task?.scheduled_date ?? defaultScheduledDate ?? ""
  );
  const [scheduledStartTime, setScheduledStartTime] = useState(
    task?.scheduled_start_time?.slice(0, 5) ?? ""
  );
  const [scheduledEndTime, setScheduledEndTime] = useState(
    task?.scheduled_end_time?.slice(0, 5) ?? ""
  );
  const [estimatedMinutes, setEstimatedMinutes] = useState(
    task?.estimated_minutes !== null && task?.estimated_minutes !== undefined
      ? String(task.estimated_minutes)
      : ""
  );
  const [actualMinutes, setActualMinutes] = useState(
    task?.actual_minutes !== null && task?.actual_minutes !== undefined
      ? String(task.actual_minutes)
      : ""
  );
  const [tagsInput, setTagsInput] = useState((task?.tags ?? []).join(", "));
  const [recurrenceRule, setRecurrenceRule] = useState<string>(
    task?.recurrence_rule ?? ""
  );
  const [isTopPriority, setIsTopPriority] = useState(
    task?.is_top_priority ?? false
  );
  const [notes, setNotes] = useState(task?.notes ?? "");

  // Subtasks
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");

  const filteredMilestones = goalId
    ? milestones.filter((m) => m.goal_id === goalId)
    : milestones;

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsedTags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    startTransition(async () => {
      const res = await upsertTaskAction({
        id: task?.id,
        goalId: goalId || null,
        milestoneId: milestoneId || null,
        projectId: projectId || null,
        title,
        description,
        priority,
        status,
        dueDate: dueDate || null,
        scheduledDate: scheduledDate || null,
        scheduledStartTime: scheduledStartTime || null,
        scheduledEndTime: scheduledEndTime || null,
        estimatedMinutes: estimatedMinutes ? Number(estimatedMinutes) : null,
        actualMinutes: actualMinutes ? Number(actualMinutes) : null,
        tags: parsedTags,
        notes,
        recurrenceRule: (recurrenceRule || null) as RecurrenceRule | null,
        isTopPriority,
      });

      if (!res.ok) {
        setError(res.error ?? "Could not save task.");
        return;
      }

      onClose();
    });
  }

  function handleAddSubtask() {
    if (!task?.id || !newSubtaskTitle.trim()) return;
    startTransition(async () => {
      const res = await addSubtaskAction(task.id, newSubtaskTitle);
      if (!res.ok) {
        setError(res.error ?? "Unable to add subtask");
        return;
      }
      setNewSubtaskTitle("");
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-widest text-[#b4a7ff]">
              {task ? "Edit Task" : "New Task"}
            </div>
            <h2 className="text-[18px] font-medium">
              {task ? task.title : "Capture an actionable step"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-[12px] text-red-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
              Task title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What specific action needs to happen?"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[13px]"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              >
                <option value="backlog">Backlog</option>
                <option value="todo">To do</option>
                <option value="in_progress">In progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Recurring schedule
              </label>
              <select
                value={recurrenceRule}
                onChange={(e) => setRecurrenceRule(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              >
                <option value="">One-time task</option>
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays (Mon–Fri)</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>

          {/* Goal / Milestone / Project Associations */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Associated goal
              </label>
              <select
                value={goalId}
                onChange={(e) => {
                  setGoalId(e.target.value);
                  setMilestoneId("");
                }}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              >
                <option value="">Standalone (No goal)</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Associated milestone
              </label>
              <select
                value={milestoneId}
                onChange={(e) => setMilestoneId(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              >
                <option value="">None</option>
                {filteredMilestones.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Associated project
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              >
                <option value="">None</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Scheduling & Time-blocking */}
          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Scheduled date
              </label>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Due date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Block start
              </label>
              <input
                type="time"
                value={scheduledStartTime}
                onChange={(e) => setScheduledStartTime(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Block end
              </label>
              <input
                type="time"
                value={scheduledEndTime}
                onChange={(e) => setScheduledEndTime(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              />
            </div>
          </div>

          {/* Durations & Tags */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Estimated duration (min)
              </label>
              <input
                type="number"
                min="0"
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                placeholder="e.g. 45"
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Actual duration (min)
              </label>
              <input
                type="number"
                min="0"
                value={actualMinutes}
                onChange={(e) => setActualMinutes(e.target.value)}
                placeholder="e.g. 50"
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Tags (comma separated)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="deep-work, research"
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[12px] cursor-pointer">
            <input
              type="checkbox"
              checked={isTopPriority}
              onChange={(e) => setIsTopPriority(e.target.checked)}
              className="h-4 w-4 accent-[#8170d4]"
            />
            <span>Pin as one of the Top 3 Priorities on its scheduled date</span>
          </label>

          <div>
            <label className="block text-[11px] text-[var(--muted)] mb-1">
              Description &amp; notes
            </label>
            <textarea
              rows={2}
              value={description || notes}
              onChange={(e) => {
                setDescription(e.target.value);
                setNotes(e.target.value);
              }}
              placeholder="Details, acceptance checklist, or links..."
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
            />
          </div>

          {/* Subtasks Section (available on existing tasks) */}
          {task?.id && (
            <div className="rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                Subtasks ({task.subtasks?.filter((s) => s.is_completed).length ?? 0}/
                {task.subtasks?.length ?? 0})
              </div>

              {(task.subtasks ?? []).length > 0 && (
                <div className="space-y-1.5">
                  {(task.subtasks ?? []).map((st) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between text-[12px]"
                    >
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => {
                            await toggleSubtaskAction(st.id, !st.is_completed);
                          })
                        }
                        className="flex items-center gap-2 text-left cursor-pointer"
                      >
                        {st.is_completed ? (
                          <CheckSquare className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Square className="h-3.5 w-3.5 text-[var(--muted)]" />
                        )}
                        <span
                          className={
                            st.is_completed
                              ? "line-through text-[var(--dim)]"
                              : ""
                          }
                        >
                          {st.title}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => {
                            await deleteSubtaskAction(st.id);
                          })
                        }
                        className="text-[var(--dim)] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  placeholder="Add a subtask..."
                  className="flex-1 rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                />
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleAddSubtask}
                  className="inline-flex items-center gap-1 rounded-md border border-[#8976da] bg-[#8170d4]/20 px-2.5 py-1.5 text-[11px] text-[#c5baff] cursor-pointer"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-[var(--line)] flex items-center justify-between">
            {task?.id ? (
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await deleteTaskAction(task.id);
                    onClose();
                  })
                }
                className="inline-flex items-center gap-1 text-[12px] text-red-400 hover:underline cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete task
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[var(--line)] px-4 py-2 text-[12px] text-[var(--muted)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center gap-2 rounded-lg border border-[#8976da] bg-[#8170d4] px-4 py-2 text-[12px] font-medium text-white hover:bg-[#9685eb] disabled:opacity-60 cursor-pointer"
              >
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {task ? "Save task" : "Create task"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
