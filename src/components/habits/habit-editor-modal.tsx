"use client";

import { useState, useTransition } from "react";
import { Loader2, Trash2, X } from "lucide-react";
import { deleteHabitAction, upsertHabitAction } from "@/lib/actions/habits";
import type {
  Habit,
  HabitFrequencyType,
  LifeCategory,
} from "@/types/database";

const WEEKDAY_OPTIONS = [
  { dow: 1, label: "Mon" },
  { dow: 2, label: "Tue" },
  { dow: 3, label: "Wed" },
  { dow: 4, label: "Thu" },
  { dow: 5, label: "Fri" },
  { dow: 6, label: "Sat" },
  { dow: 0, label: "Sun" },
];

type HabitEditorModalProps = {
  habit?: Habit | null;
  todayIso: string;
  categories: LifeCategory[];
  goals: Array<{ id: string; title: string }>;
  onClose: () => void;
};

export function HabitEditorModal({
  habit,
  todayIso,
  categories,
  goals,
  onClose,
}: HabitEditorModalProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(habit?.name ?? "");
  const [description, setDescription] = useState(habit?.description ?? "");
  const [categoryId, setCategoryId] = useState(habit?.category_id ?? "");
  const [goalId, setGoalId] = useState(habit?.goal_id ?? "");
  const [frequencyType, setFrequencyType] = useState<HabitFrequencyType>(
    habit?.frequency_type ?? "daily"
  );
  const [targetFrequency, setTargetFrequency] = useState(
    habit?.target_frequency ?? 3
  );
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(
    habit?.days_of_week?.length ? habit.days_of_week : [1, 2, 3, 4, 5]
  );
  const [startDate, setStartDate] = useState(habit?.start_date ?? todayIso);
  const [reminderTime, setReminderTime] = useState(
    habit?.reminder_time?.slice(0, 5) ?? ""
  );

  function toggleWeekday(dow: number) {
    setDaysOfWeek((prev) =>
      prev.includes(dow) ? prev.filter((d) => d !== dow) : [...prev, dow]
    );
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const effectiveDays =
      frequencyType === "weekdays" || frequencyType === "custom"
        ? daysOfWeek
        : [];
    const effectiveTarget =
      frequencyType === "daily"
        ? 7
        : frequencyType === "weekdays" || frequencyType === "custom"
        ? Math.max(1, effectiveDays.length)
        : targetFrequency;

    startTransition(async () => {
      const res = await upsertHabitAction({
        id: habit?.id,
        categoryId: categoryId || null,
        goalId: goalId || null,
        name,
        description,
        frequencyType,
        targetFrequency: effectiveTarget,
        daysOfWeek: effectiveDays,
        startDate,
        reminderTime: reminderTime || null,
      });

      if (!res.ok) {
        setError(res.error ?? "Unable to save habit.");
        return;
      }
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 shadow-2xl my-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-widest text-[#b4a7ff]">
              {habit ? "Edit Habit" : "New Recurring Habit"}
            </div>
            <h2 className="text-[18px] font-medium">
              {habit ? habit.name : "Design a sustainable routine"}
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
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-[12px] text-red-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
              Habit name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., 45 minutes deep technical reading"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[13px]"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Life category
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              >
                <option value="">Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Linked 2027 goal
              </label>
              <select
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              >
                <option value="">None</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-[var(--muted)] mb-1">
              Schedule type
            </label>
            <select
              value={frequencyType}
              onChange={(e) =>
                setFrequencyType(e.target.value as HabitFrequencyType)
              }
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
            >
              <option value="daily">Every day</option>
              <option value="weekdays">Specific weekdays</option>
              <option value="weekly">Flexible weekly target (N times / week)</option>
              <option value="custom">Custom recurring days</option>
            </select>
          </div>

          {(frequencyType === "weekdays" || frequencyType === "custom") && (
            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1.5">
                Active days of week
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAY_OPTIONS.map((opt) => {
                  const active = daysOfWeek.includes(opt.dow);
                  return (
                    <button
                      key={opt.dow}
                      type="button"
                      onClick={() => toggleWeekday(opt.dow)}
                      className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                        active
                          ? "border-[#8976da] bg-[#8170d4]/25 text-[#c5baff]"
                          : "border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {frequencyType === "weekly" && (
            <div>
              <label className="block text-[11px] text-[var(--muted)] mb-1">
                Target completions per week (1 – 7)
              </label>
              <input
                type="number"
                min={1}
                max={7}
                value={targetFrequency}
                onChange={(e) => setTargetFrequency(Number(e.target.value))}
                className="w-32 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[12px]"
              />
            </div>
          )}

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
                Optional reminder time
              </label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-[var(--muted)] mb-1">
              Description / cue (optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="When and where will this routine happen?"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
            />
          </div>

          <div className="pt-3 border-t border-[var(--line)] flex items-center justify-between">
            {habit?.id ? (
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await deleteHabitAction(habit.id);
                    onClose();
                  })
                }
                className="inline-flex items-center gap-1 text-[12px] text-red-400 hover:underline cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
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
                {habit ? "Save habit" : "Create habit"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
