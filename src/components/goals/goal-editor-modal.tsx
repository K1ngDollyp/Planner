"use client";

import { useState, useTransition } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { createCategoryAction, upsertGoalAction } from "@/lib/actions/goals";
import type {
  Goal,
  GoalStatus,
  GoalType,
  LifeCategory,
  PriorityLevel,
} from "@/types/database";

type GoalEditorModalProps = {
  goal?: Goal | null;
  categories: LifeCategory[];
  onClose: () => void;
};

export function GoalEditorModal({
  goal,
  categories,
  onClose,
}: GoalEditorModalProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState(goal?.title ?? "");
  const [categoryId, setCategoryId] = useState(goal?.category_id ?? "");
  const [description, setDescription] = useState(goal?.description ?? "");
  const [motivation, setMotivation] = useState(goal?.motivation ?? "");
  const [desiredOutcome, setDesiredOutcome] = useState(
    goal?.desired_outcome ?? ""
  );
  const [successCriteria, setSuccessCriteria] = useState(
    goal?.success_criteria ?? ""
  );
  const [goalType, setGoalType] = useState<GoalType>(
    goal?.goal_type ?? "milestone"
  );
  const [priority, setPriority] = useState<PriorityLevel>(
    goal?.priority ?? "high"
  );
  const [status, setStatus] = useState<GoalStatus>(
    goal?.status ?? "not_started"
  );
  const [startDate, setStartDate] = useState(
    goal?.start_date ?? "2027-01-01"
  );
  const [targetDate, setTargetDate] = useState(
    goal?.target_date ?? "2027-12-31"
  );
  const [targetValue, setTargetValue] = useState(
    goal?.target_value !== null && goal?.target_value !== undefined
      ? String(goal.target_value)
      : ""
  );
  const [currentValue, setCurrentValue] = useState(
    goal?.current_value !== null && goal?.current_value !== undefined
      ? String(goal.current_value)
      : "0"
  );
  const [unit, setUnit] = useState(goal?.unit ?? "");
  const [notes, setNotes] = useState(goal?.notes ?? "");

  // Inline category creation
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatColor, setNewCatColor] = useState("#a99aff");

  function handleCreateCategory() {
    if (!newCatName.trim()) return;
    startTransition(async () => {
      const res = await createCategoryAction({
        name: newCatName.trim(),
        color: newCatColor,
      });
      if (!res.ok) {
        setError(res.error ?? "Could not create category");
        return;
      }
      if (res.id) setCategoryId(res.id);
      setNewCatName("");
      setAddingCategory(false);
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const res = await upsertGoalAction({
        id: goal?.id,
        categoryId: categoryId || null,
        title,
        description,
        motivation,
        desiredOutcome,
        successCriteria,
        goalType,
        priority,
        status,
        startDate: startDate || null,
        targetDate: targetDate || null,
        targetValue:
          goalType === "numeric" && targetValue ? Number(targetValue) : null,
        currentValue:
          goalType === "numeric" || goalType === "percentage"
            ? Number(currentValue || 0)
            : 0,
        unit: goalType === "numeric" ? unit || null : null,
        notes,
      });

      if (!res.ok) {
        setError(res.error ?? "Unable to save goal.");
        return;
      }
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <div className="text-[10px] font-semibold tracking-widest uppercase text-[#b4a7ff]">
              {goal ? "Edit Goal" : "New 2027 Goal"}
            </div>
            <h2 className="text-[18px] font-medium">
              {goal ? goal.title : "Define a measurable annual ambition"}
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

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-[12px] text-red-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
              Goal title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Complete AWS Solutions Architect certification"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[13px]"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-medium text-[var(--muted)]">
                  Life category
                </label>
                <button
                  type="button"
                  onClick={() => setAddingCategory((v) => !v)}
                  className="text-[10px] text-[#b4a7ff] hover:underline cursor-pointer"
                >
                  + New category
                </button>
              </div>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[12px]"
              >
                <option value="">Uncategorized</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                Goal type (progress formula)
              </label>
              <select
                value={goalType}
                onChange={(e) => setGoalType(e.target.value as GoalType)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[12px]"
              >
                <option value="milestone">Milestone-based (from milestones/tasks)</option>
                <option value="numeric">Numeric target (current / target)</option>
                <option value="binary">Binary outcome (Done / Not done)</option>
                <option value="percentage">Percentage-based check-ins</option>
              </select>
            </div>
          </div>

          {addingCategory && (
            <div className="flex items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5">
              <input
                type="color"
                value={newCatColor}
                onChange={(e) => setNewCatColor(e.target.value)}
                className="h-7 w-8 rounded border-0 bg-transparent cursor-pointer"
              />
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Category name"
                className="flex-1 rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
              />
              <button
                type="button"
                onClick={handleCreateCategory}
                disabled={isPending}
                className="inline-flex items-center gap-1 rounded-md bg-[#8170d4] px-3 py-1.5 text-[11px] font-medium text-white cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Add
              </button>
            </div>
          )}

          {goalType === "numeric" && (
            <div className="grid gap-3 sm:grid-cols-3 rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3">
              <div>
                <label className="block text-[11px] text-[var(--muted)] mb-1">
                  Target value *
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  placeholder="e.g., 24"
                  className="w-full rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--muted)] mb-1">
                  Starting / current value
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={currentValue}
                  onChange={(e) => setCurrentValue(e.target.value)}
                  className="w-full rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--muted)] mb-1">
                  Unit
                </label>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="books, NGN, km"
                  className="w-full rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
                />
              </div>
            </div>
          )}

          {goalType === "percentage" && (
            <div className="rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3">
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Initial completion % (auto-calculated once milestones or tasks are attached)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={currentValue}
                onChange={(e) => setCurrentValue(e.target.value)}
                className="w-40 rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[12px]"
              />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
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
              <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as GoalStatus)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              >
                <option value="not_started">Not started</option>
                <option value="in_progress">In progress</option>
                <option value="on_track">On track</option>
                <option value="needs_attention">Needs attention</option>
                <option value="at_risk">At risk</option>
                <option value="completed">Completed</option>
                <option value="paused">Paused</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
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
              <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                Target date
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                Reason / motivation (Why)
              </label>
              <textarea
                rows={2}
                value={motivation}
                onChange={(e) => setMotivation(e.target.value)}
                placeholder="Why does achieving this matter to you?"
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                Desired outcome
              </label>
              <textarea
                rows={2}
                value={desiredOutcome}
                onChange={(e) => setDesiredOutcome(e.target.value)}
                placeholder="What concrete state will exist when finished?"
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                Success criteria
              </label>
              <textarea
                rows={2}
                value={successCriteria}
                onChange={(e) => setSuccessCriteria(e.target.value)}
                placeholder="How will you verify completion objectively?"
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                Description &amp; notes
              </label>
              <textarea
                rows={2}
                value={description || notes}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setNotes(e.target.value);
                }}
                placeholder="Context, constraints, or execution notes..."
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--line)] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--line)] px-4 py-2 text-[12px] text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-2 rounded-lg border border-[#8976da] bg-[#8170d4] px-4 py-2 text-[12px] font-medium text-white hover:bg-[#9685eb] disabled:opacity-60 cursor-pointer"
            >
              {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {goal ? "Save changes" : "Create goal"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
