"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Loader2, Plus, Trash2 } from "lucide-react";
import {
  saveOnboardingAction,
  skipOnboardingAction,
} from "@/lib/actions/onboarding";
import type { GoalType, PriorityLevel } from "@/types/database";

const SUGGESTED_CATEGORIES = [
  { name: "Career & Craft", description: "Professional growth, leadership, and meaningful work", color: "#a99aff" },
  { name: "Health & Vitality", description: "Fitness, sleep, nutrition, and sustainable energy", color: "#7cc8a2" },
  { name: "Financial Freedom", description: "Savings, investments, and intentional spending", color: "#eab366" },
  { name: "Learning & Mastery", description: "Certifications, books, and skill acquisition", color: "#72b5f2" },
  { name: "Relationships & Family", description: "Deep connections, community, and presence", color: "#f08ca2" },
  { name: "Personal Projects", description: "Side builds, creative output, and independent ventures", color: "#c294f7" },
];

const COMMON_TIMEZONES = [
  "Africa/Lagos",
  "UTC",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Asia/Dubai",
  "Asia/Singapore",
  "Africa/Nairobi",
  "Africa/Johannesburg",
];

const COMMON_CURRENCIES = ["NGN", "USD", "EUR", "GBP", "KES", "ZAR", "CAD"];

const STEP_TITLES = [
  "Welcome",
  "2027 Vision",
  "Life Categories",
  "Top 3 Priorities",
  "First Goals",
  "Milestones",
  "Working Hours",
  "Reminders",
];

type GoalDraft = {
  title: string;
  categoryName: string;
  motivation: string;
  goalType: GoalType;
  priority: PriorityLevel;
  targetDate: string;
  targetValue?: number;
  unit?: string;
};

type MilestoneDraft = {
  goalIndex: number;
  title: string;
  quarter: number;
  targetDate: string;
};

type OnboardingWizardProps = {
  initialName?: string;
  initialTimezone?: string;
  initialCurrency?: string;
  initialSecondaryCurrency?: string;
  initialStep?: number;
  isSupabaseConfigured: boolean;
};

export function OnboardingWizard({
  initialName = "",
  initialTimezone = "Africa/Lagos",
  initialCurrency = "NGN",
  initialSecondaryCurrency = "",
  initialStep = 1,
  isSupabaseConfigured,
}: OnboardingWizardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [step, setStep] = useState(Math.min(Math.max(initialStep, 1), 8));
  const [error, setError] = useState<string | null>(null);

  // Step 1
  const [fullName, setFullName] = useState(initialName);
  const [timezone, setTimezone] = useState(initialTimezone);
  const [currency, setCurrency] = useState(initialCurrency);
  const [secondaryCurrency, setSecondaryCurrency] = useState(
    initialSecondaryCurrency
  );

  // Step 2
  const [visionStatement, setVisionStatement] = useState("");

  // Step 3
  const [selectedCategories, setSelectedCategories] = useState<
    Array<{ name: string; description?: string; color: string }>
  >([]);
  const [customCatName, setCustomCatName] = useState("");

  // Step 4
  const [priorities, setPriorities] = useState(["", "", ""]);

  // Step 5
  const [goals, setGoals] = useState<GoalDraft[]>([]);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalCategory, setGoalCategory] = useState("");
  const [goalMotivation, setGoalMotivation] = useState("");
  const [goalType, setGoalType] = useState<GoalType>("milestone");
  const [goalPriority, setGoalPriority] = useState<PriorityLevel>("high");
  const [goalTargetDate, setGoalTargetDate] = useState("2027-12-31");
  const [goalTargetValue, setGoalTargetValue] = useState("");
  const [goalUnit, setGoalUnit] = useState("");

  // Step 6
  const [milestones, setMilestones] = useState<MilestoneDraft[]>([]);
  const [msGoalIndex, setMsGoalIndex] = useState(0);
  const [msTitle, setMsTitle] = useState("");
  const [msQuarter, setMsQuarter] = useState(1);

  // Step 7
  const [workStartTime, setWorkStartTime] = useState("08:00");
  const [workEndTime, setWorkEndTime] = useState("17:00");
  const [weekStart, setWeekStart] = useState(1);

  // Step 8
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [deadlineReminders, setDeadlineReminders] = useState(true);
  const [habitReminders, setHabitReminders] = useState(true);
  const [reviewReminders, setReviewReminders] = useState(true);

  function toggleSuggestedCategory(cat: {
    name: string;
    description: string;
    color: string;
  }) {
    setSelectedCategories((prev) => {
      const exists = prev.some(
        (c) => c.name.toLowerCase() === cat.name.toLowerCase()
      );
      if (exists) {
        return prev.filter(
          (c) => c.name.toLowerCase() !== cat.name.toLowerCase()
        );
      }
      return [...prev, cat];
    });
  }

  function addCustomCategory() {
    const trimmed = customCatName.trim();
    if (!trimmed) return;
    if (
      selectedCategories.some(
        (c) => c.name.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      setCustomCatName("");
      return;
    }
    setSelectedCategories((prev) => [
      ...prev,
      { name: trimmed, color: "#a99aff" },
    ]);
    setCustomCatName("");
  }

  function addGoalDraft() {
    if (goalTitle.trim().length < 2) {
      setError("Enter a goal title with at least 2 characters.");
      return;
    }
    setError(null);
    setGoals((prev) => [
      ...prev,
      {
        title: goalTitle.trim(),
        categoryName: goalCategory,
        motivation: goalMotivation.trim(),
        goalType,
        priority: goalPriority,
        targetDate: goalTargetDate,
        targetValue:
          goalType === "numeric" && goalTargetValue
            ? Number(goalTargetValue)
            : undefined,
        unit: goalType === "numeric" ? goalUnit.trim() : undefined,
      },
    ]);
    setGoalTitle("");
    setGoalMotivation("");
    setGoalTargetValue("");
    setGoalUnit("");
  }

  function addMilestoneDraft() {
    if (msTitle.trim().length < 2) {
      setError("Enter a milestone title.");
      return;
    }
    setError(null);
    setMilestones((prev) => [
      ...prev,
      {
        goalIndex: msGoalIndex,
        title: msTitle.trim(),
        quarter: msQuarter,
        targetDate: "",
      },
    ]);
    setMsTitle("");
  }

  function handleSkipForLater() {
    startTransition(async () => {
      await skipOnboardingAction(step);
      router.push("/");
      router.refresh();
    });
  }

  function handleComplete(markCompleted: boolean) {
    setError(null);
    startTransition(async () => {
      const res = await saveOnboardingAction({
        fullName,
        timezone,
        currency,
        secondaryCurrency: secondaryCurrency || null,
        visionStatement,
        categories: selectedCategories,
        topPriorities: priorities,
        goals,
        milestones,
        workStartTime,
        workEndTime,
        weekStart,
        notificationsEnabled,
        deadlineReminders,
        habitReminders,
        reviewReminders,
        markCompleted,
        currentStep: step,
      });

      if (!res.ok) {
        setError(res.error ?? "Could not save onboarding.");
        return;
      }

      router.push("/");
      router.refresh();
    });
  }

  return (
    <div className="max-w-2xl mx-auto py-6">
      {!isSupabaseConfigured && (
        <div className="mb-5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-[12px] text-amber-200">
          Supabase environment variables are not configured yet. You can preview all 8 onboarding steps now, and connect Supabase in <code>.env.local</code> to persist your setup.
        </div>
      )}

      {/* Progress Indicator */}
      <div className="mb-6">
        <div className="flex items-center justify-between text-[11px] text-[var(--muted)] mb-2">
          <span>
            Step {step} of 8 — <strong className="text-[var(--text)]">{STEP_TITLES[step - 1]}</strong>
          </span>
          <button
            type="button"
            onClick={handleSkipForLater}
            disabled={isPending}
            className="text-[#b4a7ff] hover:underline cursor-pointer"
          >
            Complete onboarding later
          </button>
        </div>
        <div className="grid grid-cols-8 gap-1.5">
          {STEP_TITLES.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx + 1)}
              aria-label={`Go to step ${idx + 1}: ${label}`}
              className={`h-1.5 rounded-full transition cursor-pointer ${
                idx + 1 <= step ? "bg-[#8876ef]" : "bg-[var(--line)]"
              }`}
            />
          ))}
        </div>
      </div>

      <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 sm:p-8">
        {error && (
          <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-[12px] text-red-200">
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <div className="eyebrow">
                <span className="spark">✳</span> STEP 1 · WELCOME TO 2027 OS
              </div>
              <h2 className="text-[22px] font-medium mb-1.5">
                Plan with intention. Execute with discipline.
              </h2>
              <p className="text-[12px] text-[var(--muted)] leading-relaxed">
                This setup helps you define your 2027 direction without filling your workspace with noise. Every step is optional and editable anytime.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-[var(--muted)] mb-1.5">
                  Your name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="How should 2027 OS greet you?"
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[13px] text-[var(--text)] focus:border-[#8976da] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--muted)] mb-1.5">
                  Timezone
                </label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[13px] text-[var(--text)] focus:border-[#8976da] focus:outline-none"
                >
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--muted)] mb-1.5">
                  Primary currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[13px] text-[var(--text)] focus:border-[#8976da] focus:outline-none"
                >
                  {COMMON_CURRENCIES.map((curr) => (
                    <option key={curr} value={curr}>
                      {curr}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--muted)] mb-1.5">
                  Secondary currency (optional)
                </label>
                <select
                  value={secondaryCurrency}
                  onChange={(e) => setSecondaryCurrency(e.target.value)}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[13px] text-[var(--text)] focus:border-[#8976da] focus:outline-none"
                >
                  <option value="">None</option>
                  {COMMON_CURRENCIES.filter((c) => c !== currency).map((curr) => (
                    <option key={curr} value={curr}>
                      {curr}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div>
              <div className="eyebrow">
                <span className="spark">✳</span> STEP 2 · ANNUAL DIRECTION
              </div>
              <h2 className="text-[20px] font-medium mb-1">
                Define your vision for 2027
              </h2>
              <p className="text-[12px] text-[var(--muted)]">
                In a few honest sentences, what would make December 2027 feel meaningful and well-lived?
              </p>
            </div>

            <textarea
              rows={5}
              value={visionStatement}
              onChange={(e) => setVisionStatement(e.target.value)}
              placeholder="Write your 2027 vision in your own words..."
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3 text-[13px] text-[var(--text)] leading-relaxed focus:border-[#8976da] focus:outline-none"
            />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div>
              <div className="eyebrow">
                <span className="spark">✳</span> STEP 3 · LIFE ARCHITECTURE
              </div>
              <h2 className="text-[20px] font-medium mb-1">
                Select your life categories
              </h2>
              <p className="text-[12px] text-[var(--muted)]">
                Choose the arenas you actively want to track this year, or create your own.
              </p>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {SUGGESTED_CATEGORIES.map((cat) => {
                const isSelected = selectedCategories.some(
                  (c) => c.name.toLowerCase() === cat.name.toLowerCase()
                );
                return (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => toggleSuggestedCategory(cat)}
                    className={`text-left rounded-lg border p-3.5 transition cursor-pointer ${
                      isSelected
                        ? "border-[#8976da] bg-[#8170d4]/15"
                        : "border-[var(--line)] bg-[var(--bg)] hover:border-[#514b6b]"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="flex items-center gap-2 text-[12px] font-medium">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: cat.color }}
                        />
                        {cat.name}
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 text-[#b4a7ff]" />}
                    </div>
                    <p className="text-[11px] text-[var(--muted)] m-0">
                      {cat.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={customCatName}
                onChange={(e) => setCustomCatName(e.target.value)}
                placeholder="Add a custom category..."
                className="flex-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[12px] text-[var(--text)] focus:border-[#8976da] focus:outline-none"
              />
              <button
                type="button"
                onClick={addCustomCategory}
                className="rounded-lg border border-[var(--line)] bg-[var(--panel-2)] px-3.5 py-2 text-[12px] font-medium hover:border-[#8976da] cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div>
              <div className="eyebrow">
                <span className="spark">✳</span> STEP 4 · FOCUS FILTER
              </div>
              <h2 className="text-[20px] font-medium mb-1">
                Your three most important annual priorities
              </h2>
              <p className="text-[12px] text-[var(--muted)]">
                If you could only move three major needles in 2027, what would they be?
              </p>
            </div>

            <div className="space-y-3">
              {[0, 1, 2].map((idx) => (
                <div key={idx}>
                  <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                    Priority {idx + 1}
                  </label>
                  <input
                    type="text"
                    value={priorities[idx] ?? ""}
                    onChange={(e) => {
                      const next = [...priorities];
                      next[idx] = e.target.value;
                      setPriorities(next);
                    }}
                    placeholder={`Annual priority #${idx + 1}`}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[13px] text-[var(--text)] focus:border-[#8976da] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-5">
            <div>
              <div className="eyebrow">
                <span className="spark">✳</span> STEP 5 · MEASURABLE OUTCOMES
              </div>
              <h2 className="text-[20px] font-medium mb-1">
                Create your first goals
              </h2>
              <p className="text-[12px] text-[var(--muted)]">
                Add one or two clear goals to start, or skip and create them later from the Goals module.
              </p>
            </div>

            {goals.length > 0 && (
              <div className="space-y-2">
                {goals.map((g, idx) => (
                  <div
                    key={`${g.title}-${idx}`}
                    className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-[13px] font-medium">{g.title}</div>
                      <div className="text-[11px] text-[var(--muted)]">
                        {g.goalType} · {g.priority} priority
                        {g.categoryName ? ` · ${g.categoryName}` : ""}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setGoals((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove goal"
                      className="text-[var(--dim)] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-lg border border-[var(--line)] bg-[var(--bg)] p-4 space-y-3">
              <input
                type="text"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="Goal title"
                className="w-full rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[13px] focus:border-[#8976da] focus:outline-none"
              />

              <div className="grid gap-3 sm:grid-cols-3">
                <select
                  value={goalCategory}
                  onChange={(e) => setGoalCategory(e.target.value)}
                  className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-2 text-[12px]"
                >
                  <option value="">Category (optional)</option>
                  {selectedCategories.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  value={goalType}
                  onChange={(e) => setGoalType(e.target.value as GoalType)}
                  className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-2 text-[12px]"
                >
                  <option value="milestone">Milestone-based</option>
                  <option value="numeric">Numeric target</option>
                  <option value="percentage">Percentage-based</option>
                  <option value="binary">Binary (Done / Not done)</option>
                </select>

                <select
                  value={goalPriority}
                  onChange={(e) => setGoalPriority(e.target.value as PriorityLevel)}
                  className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-2 text-[12px]"
                >
                  <option value="critical">Critical priority</option>
                  <option value="high">High priority</option>
                  <option value="medium">Medium priority</option>
                  <option value="low">Low priority</option>
                </select>
              </div>

              {goalType === "numeric" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="number"
                    min="1"
                    value={goalTargetValue}
                    onChange={(e) => setGoalTargetValue(e.target.value)}
                    placeholder="Target number (e.g. 12)"
                    className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[12px]"
                  />
                  <input
                    type="text"
                    value={goalUnit}
                    onChange={(e) => setGoalUnit(e.target.value)}
                    placeholder="Unit (e.g. books, NGN)"
                    className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[12px]"
                  />
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={goalMotivation}
                  onChange={(e) => setGoalMotivation(e.target.value)}
                  placeholder="Why this matters (optional)"
                  className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[12px]"
                />
                <input
                  type="date"
                  value={goalTargetDate}
                  onChange={(e) => setGoalTargetDate(e.target.value)}
                  className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[12px]"
                />
              </div>

              <button
                type="button"
                onClick={addGoalDraft}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#8976da] bg-[#8170d4]/20 px-3 py-1.5 text-[12px] font-medium text-[#c5baff] hover:bg-[#8170d4]/30 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add goal to list
              </button>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-5">
            <div>
              <div className="eyebrow">
                <span className="spark">✳</span> STEP 6 · QUARTERLY CHECKPOINTS
              </div>
              <h2 className="text-[20px] font-medium mb-1">
                Define optional milestones
              </h2>
              <p className="text-[12px] text-[var(--muted)]">
                Break your annual goals into quarterly checkpoints so progress stays tangible.
              </p>
            </div>

            {goals.length === 0 ? (
              <div className="rounded-lg border border-[var(--line)] bg-[var(--bg)] p-5 text-[12px] text-[var(--muted)]">
                You haven&apos;t added any goals in Step 5 yet. You can continue to Step 7 and add goals &amp; milestones anytime later.
              </div>
            ) : (
              <>
                {milestones.length > 0 && (
                  <div className="space-y-2">
                    {milestones.map((m, idx) => (
                      <div
                        key={`${m.title}-${idx}`}
                        className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-[12px]"
                      >
                        <div>
                          <span className="font-medium">Q{m.quarter}: {m.title}</span>
                          <span className="block text-[11px] text-[var(--muted)]">
                            Goal: {goals[m.goalIndex]?.title}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setMilestones((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-[var(--dim)] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="rounded-lg border border-[var(--line)] bg-[var(--bg)] p-4 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      value={msGoalIndex}
                      onChange={(e) => setMsGoalIndex(Number(e.target.value))}
                      className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-2 text-[12px]"
                    >
                      {goals.map((g, idx) => (
                        <option key={`${g.title}-${idx}`} value={idx}>
                          {g.title}
                        </option>
                      ))}
                    </select>

                    <select
                      value={msQuarter}
                      onChange={(e) => setMsQuarter(Number(e.target.value))}
                      className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-2 text-[12px]"
                    >
                      <option value={1}>Q1 (Jan – Mar)</option>
                      <option value={2}>Q2 (Apr – Jun)</option>
                      <option value={3}>Q3 (Jul – Sep)</option>
                      <option value={4}>Q4 (Oct – Dec)</option>
                    </select>
                  </div>

                  <input
                    type="text"
                    value={msTitle}
                    onChange={(e) => setMsTitle(e.target.value)}
                    placeholder="Milestone checkpoint title"
                    className="w-full rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[13px]"
                  />

                  <button
                    type="button"
                    onClick={addMilestoneDraft}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#8976da] bg-[#8170d4]/20 px-3 py-1.5 text-[12px] font-medium text-[#c5baff] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add milestone
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {step === 7 && (
          <div className="space-y-5">
            <div>
              <div className="eyebrow">
                <span className="spark">✳</span> STEP 7 · DAILY RHYTHM
              </div>
              <h2 className="text-[20px] font-medium mb-1">
                Set your preferred working hours
              </h2>
              <p className="text-[12px] text-[var(--muted)]">
                Used by the daily time-blocker so your schedule respects your energy and boundaries.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-medium text-[var(--muted)] mb-1.5">
                  Workday starts
                </label>
                <input
                  type="time"
                  value={workStartTime}
                  onChange={(e) => setWorkStartTime(e.target.value)}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[13px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--muted)] mb-1.5">
                  Workday ends
                </label>
                <input
                  type="time"
                  value={workEndTime}
                  onChange={(e) => setWorkEndTime(e.target.value)}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[13px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--muted)] mb-1.5">
                  Week starts on
                </label>
                <select
                  value={weekStart}
                  onChange={(e) => setWeekStart(Number(e.target.value))}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[13px]"
                >
                  <option value={1}>Monday</option>
                  <option value={0}>Sunday</option>
                  <option value={6}>Saturday</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {step === 8 && (
          <div className="space-y-5">
            <div>
              <div className="eyebrow">
                <span className="spark">✳</span> STEP 8 · CALM ACCOUNTABILITY
              </div>
              <h2 className="text-[20px] font-medium mb-1">
                Configure reminders &amp; review prompts
              </h2>
              <p className="text-[12px] text-[var(--muted)]">
                Choose only the nudges that help you stay consistent without notification fatigue.
              </p>
            </div>

            <div className="space-y-3">
              {[
                {
                  label: "Enable workspace notifications",
                  desc: "Master toggle for in-app reminders and digests",
                  checked: notificationsEnabled,
                  onChange: setNotificationsEnabled,
                },
                {
                  label: "Upcoming deadline & milestone reminders",
                  desc: "Surface tasks and milestones approaching their due date",
                  checked: deadlineReminders,
                  onChange: setDeadlineReminders,
                },
                {
                  label: "Habit schedule check-ins",
                  desc: "Gentle prompts for active recurring habits",
                  checked: habitReminders,
                  onChange: setHabitReminders,
                },
                {
                  label: "Weekly & monthly review prompts",
                  desc: "Structured end-of-week and end-of-month reflection reminders",
                  checked: reviewReminders,
                  onChange: setReviewReminders,
                },
              ].map((item) => (
                <label
                  key={item.label}
                  className="flex items-start justify-between gap-4 rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3.5 cursor-pointer"
                >
                  <div>
                    <div className="text-[13px] font-medium">{item.label}</div>
                    <div className="text-[11px] text-[var(--muted)]">{item.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => item.onChange(e.target.checked)}
                    className="mt-1 h-4 w-4 accent-[#8170d4]"
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="mt-8 pt-5 border-t border-[var(--line)] flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={step === 1 || isPending}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] px-3.5 py-2 text-[12px] text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>

          <div className="flex items-center gap-2.5">
            {step < 8 ? (
              <>
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(8, s + 1))}
                  className="rounded-lg px-3 py-2 text-[12px] text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                >
                  Skip step
                </button>
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(8, s + 1))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#8976da] bg-[#8170d4] px-4 py-2 text-[12px] font-medium text-white hover:bg-[#9685eb] cursor-pointer"
                >
                  Continue <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleComplete(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#8976da] bg-[#8170d4] px-5 py-2 text-[12px] font-medium text-white hover:bg-[#9685eb] disabled:opacity-60 cursor-pointer"
              >
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Finish setup &amp; open Command Center
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
