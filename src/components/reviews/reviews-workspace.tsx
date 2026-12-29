"use client";

import { useMemo, useState, useTransition } from "react";
import {
  Archive,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  History,
  Loader2,
  Pause,
  Play,
} from "lucide-react";
import {
  addDaysIso,
  formatShortDateLabel,
  parseIsoDate,
} from "@/lib/domain/dates";
import {
  computeMonthlyReviewSummary,
  computeWeeklyReviewSummary,
} from "@/lib/domain/reviews";
import {
  quickAdjustGoalFromReviewAction,
  quickAdjustMilestoneFromReviewAction,
  saveMonthlyReviewAction,
  saveWeeklyReviewAction,
} from "@/lib/actions/reviews";
import type { ReviewsWorkspaceData } from "@/lib/data/reviews";
import type { MilestoneStatus, PriorityLevel } from "@/types/database";

type ReviewTab = "weekly" | "monthly" | "history";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function ReviewsWorkspace({ data }: { data: ReviewsWorkspaceData }) {
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<ReviewTab>("weekly");
  const [feedback, setFeedback] = useState<string | null>(null);

  // Weekly state
  const [weekStartIso, setWeekStartIso] = useState(data.currentWeekStartIso);
  const existingWeekly = useMemo(
    () =>
      data.weeklyReviews.find((r) => r.week_start_date === weekStartIso) ?? null,
    [data.weeklyReviews, weekStartIso]
  );

  const [wkAchievements, setWkAchievements] = useState(
    existingWeekly?.achievements ?? ""
  );
  const [wkChallenges, setWkChallenges] = useState(
    existingWeekly?.challenges ?? ""
  );
  const [wkLessons, setWkLessons] = useState(existingWeekly?.lessons ?? "");
  const [wkNextPriorities, setWkNextPriorities] = useState(
    existingWeekly?.next_week_priorities ?? ""
  );

  const [trackedWeek, setTrackedWeek] = useState(weekStartIso);
  if (trackedWeek !== weekStartIso) {
    setTrackedWeek(weekStartIso);
    const found =
      data.weeklyReviews.find((r) => r.week_start_date === weekStartIso) ?? null;
    setWkAchievements(found?.achievements ?? "");
    setWkChallenges(found?.challenges ?? "");
    setWkLessons(found?.lessons ?? "");
    setWkNextPriorities(found?.next_week_priorities ?? "");
  }

  // Monthly state
  const todayDt = parseIsoDate(data.todayIso);
  const [reviewYear, setReviewYear] = useState(todayDt.getUTCFullYear());
  const [reviewMonth, setReviewMonth] = useState(todayDt.getUTCMonth() + 1);

  const existingMonthly = useMemo(
    () =>
      data.monthlyReviews.find(
        (r) => r.year === reviewYear && r.month === reviewMonth
      ) ?? null,
    [data.monthlyReviews, reviewYear, reviewMonth]
  );

  const [moAchievements, setMoAchievements] = useState(
    existingMonthly?.achievements ?? ""
  );
  const [moImprovements, setMoImprovements] = useState(
    existingMonthly?.improvements ?? ""
  );
  const [moReconsider, setMoReconsider] = useState(
    existingMonthly?.goals_to_reconsider ?? ""
  );
  const [moNextPriorities, setMoNextPriorities] = useState(
    existingMonthly?.next_month_priorities ?? ""
  );

  const monthKey = `${reviewYear}-${reviewMonth}`;
  const [trackedMonthKey, setTrackedMonthKey] = useState(monthKey);
  if (trackedMonthKey !== monthKey) {
    setTrackedMonthKey(monthKey);
    const found =
      data.monthlyReviews.find(
        (r) => r.year === reviewYear && r.month === reviewMonth
      ) ?? null;
    setMoAchievements(found?.achievements ?? "");
    setMoImprovements(found?.improvements ?? "");
    setMoReconsider(found?.goals_to_reconsider ?? "");
    setMoNextPriorities(found?.next_month_priorities ?? "");
  }

  const weeklyComputed = useMemo(
    () =>
      computeWeeklyReviewSummary({
        weekStartIso,
        tasks: data.tasks,
        goals: data.goals,
        habits: data.habits,
        habitLogs: data.habitLogs,
        focusSessions: data.focusSessions,
      }),
    [
      weekStartIso,
      data.tasks,
      data.goals,
      data.habits,
      data.habitLogs,
      data.focusSessions,
    ]
  );

  const monthlyComputed = useMemo(
    () =>
      computeMonthlyReviewSummary({
        year: reviewYear,
        month: reviewMonth,
        tasks: data.tasks,
        goals: data.goals,
        milestones: data.milestones,
        habits: data.habits,
        habitLogs: data.habitLogs,
        focusSessions: data.focusSessions,
      }),
    [
      reviewYear,
      reviewMonth,
      data.tasks,
      data.goals,
      data.milestones,
      data.habits,
      data.habitLogs,
      data.focusSessions,
    ]
  );

  function handleSaveWeekly(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await saveWeeklyReviewAction({
        weekStartDate: weekStartIso,
        summary: weeklyComputed as unknown as Record<string, unknown>,
        achievements: wkAchievements,
        challenges: wkChallenges,
        lessons: wkLessons,
        nextWeekPriorities: wkNextPriorities,
      });
      setFeedback(
        res.ok
          ? `Weekly review saved for ${weekStartIso}.`
          : res.error ?? "Unable to save weekly review."
      );
    });
  }

  function handleSaveMonthly(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await saveMonthlyReviewAction({
        year: reviewYear,
        month: reviewMonth,
        summary: monthlyComputed as unknown as Record<string, unknown>,
        achievements: moAchievements,
        improvements: moImprovements,
        goalsToReconsider: moReconsider,
        nextMonthPriorities: moNextPriorities,
      });
      setFeedback(
        res.ok
          ? `Monthly review saved for ${MONTH_NAMES[reviewMonth - 1]} ${reviewYear}.`
          : res.error ?? "Unable to save monthly review."
      );
    });
  }

  return (
    <div className="content section-content">
      <div className="section-page-heading">
        <div>
          <div className="eyebrow">
            <span className="spark">✳</span>CONTINUOUS IMPROVEMENT
          </div>
          <h1>
            Weekly &amp; monthly <span>reviews.</span>
          </h1>
          <p className="welcome-sub">
            Unfinished tasks are capacity signals, not failure. Identify patterns, recalibrate deadlines, and reset cleanly.
          </p>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <a
            href="/api/calendar/export"
            className="rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[11px] font-medium hover:border-[#8976da]"
          >
            Export .ics
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="setup-button cursor-pointer"
          >
            Print / Save PDF Report
          </button>
        </div>
      </div>

      {feedback && (
        <div className="mb-4 rounded-lg border border-[#8976da]/40 bg-[#8170d4]/15 px-4 py-2.5 text-[12px] text-[#d5ccff]">
          {feedback}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--line)] pb-3 mb-5">
        <button
          type="button"
          onClick={() => setTab("weekly")}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-medium cursor-pointer ${
            tab === "weekly"
              ? "bg-[#8170d4]/20 text-[#c5baff] border border-[#8976da]/50"
              : "text-[var(--muted)]"
          }`}
        >
          <CalendarDays className="h-3.5 w-3.5" /> Weekly Review
        </button>
        <button
          type="button"
          onClick={() => setTab("monthly")}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-medium cursor-pointer ${
            tab === "monthly"
              ? "bg-[#8170d4]/20 text-[#c5baff] border border-[#8976da]/50"
              : "text-[var(--muted)]"
          }`}
        >
          <Calendar className="h-3.5 w-3.5" /> Monthly Review
        </button>
        <button
          type="button"
          onClick={() => setTab("history")}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-medium cursor-pointer ${
            tab === "history"
              ? "bg-[#8170d4]/20 text-[#c5baff] border border-[#8976da]/50"
              : "text-[var(--muted)]"
          }`}
        >
          <History className="h-3.5 w-3.5" /> Review History (
          {data.weeklyReviews.length + data.monthlyReviews.length})
        </button>
      </div>

      {/* TAB 1: WEEKLY REVIEW */}
      {tab === "weekly" && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            {/* Week Picker */}
            <div className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--panel)] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWeekStartIso(addDaysIso(weekStartIso, -7))}
                  className="p-1 rounded border border-[var(--line)] cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setWeekStartIso(data.currentWeekStartIso)}
                  className="rounded border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-[11px] cursor-pointer"
                >
                  Current week
                </button>
                <button
                  type="button"
                  onClick={() => setWeekStartIso(addDaysIso(weekStartIso, 7))}
                  className="p-1 rounded border border-[var(--line)] cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <span className="text-[12px] font-medium ml-1">
                  {formatShortDateLabel(weeklyComputed.weekStartIso)} –{" "}
                  {formatShortDateLabel(weeklyComputed.weekEndIso)}
                </span>
              </div>
              {existingWeekly && (
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">
                  Saved
                </span>
              )}
            </div>

            {/* Verified Week Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-3">
                <div className="text-[9px] uppercase text-[var(--dim)]">
                  COMPLETED TASKS
                </div>
                <div className="text-[18px] font-medium mt-1 text-emerald-300">
                  {weeklyComputed.completedTasksCount}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-3">
                <div className="text-[9px] uppercase text-[var(--dim)]">
                  CARRIED / OPEN
                </div>
                <div className="text-[18px] font-medium mt-1">
                  {weeklyComputed.uncompletedTasksCount}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-3">
                <div className="text-[9px] uppercase text-[var(--dim)]">
                  HABIT CONSISTENCY
                </div>
                <div className="text-[18px] font-medium mt-1 text-[#b4a7ff]">
                  {weeklyComputed.habitConsistencyPct}%
                </div>
              </div>
              <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-3">
                <div className="text-[9px] uppercase text-[var(--dim)]">
                  FOCUS TIME
                </div>
                <div className="text-[18px] font-medium mt-1">
                  {weeklyComputed.focusMinutes}m
                </div>
              </div>
            </div>

            {/* Completed & Uncompleted Priority Evidence */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3.5 space-y-2">
                <div className="text-[11px] font-medium text-emerald-300">
                  Completed priorities ({weeklyComputed.completedPriorityTitles.length})
                </div>
                {weeklyComputed.completedPriorityTitles.length === 0 ? (
                  <p className="text-[11px] text-[var(--muted)] m-0">
                    No high/top priorities marked completed in this window.
                  </p>
                ) : (
                  <ul className="space-y-1 text-[11px] list-disc list-inside text-[var(--text)]">
                    {weeklyComputed.completedPriorityTitles.map((t, i) => (
                      <li key={`${t}-${i}`}>{t}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3.5 space-y-2">
                <div className="text-[11px] font-medium text-amber-200">
                  Uncompleted priorities ({weeklyComputed.uncompletedPriorityTitles.length})
                </div>
                {weeklyComputed.uncompletedPriorityTitles.length === 0 ? (
                  <p className="text-[11px] text-[var(--muted)] m-0">
                    No open priorities remaining for this week.
                  </p>
                ) : (
                  <ul className="space-y-1 text-[11px] list-disc list-inside text-[var(--muted)]">
                    {weeklyComputed.uncompletedPriorityTitles.map((t, i) => (
                      <li key={`${t}-${i}`}>{t}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Reflection Form */}
            <form
              onSubmit={handleSaveWeekly}
              className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-5 space-y-3.5"
            >
              <div>
                <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                  Biggest achievements
                </label>
                <textarea
                  rows={2}
                  value={wkAchievements}
                  onChange={(e) => setWkAchievements(e.target.value)}
                  placeholder="What moved forward meaningfully?"
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                  Challenges &amp; scheduling friction
                </label>
                <textarea
                  rows={2}
                  value={wkChallenges}
                  onChange={(e) => setWkChallenges(e.target.value)}
                  placeholder="Where was your schedule overloaded or disrupted?"
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                  Patterns &amp; lessons learned
                </label>
                <textarea
                  rows={2}
                  value={wkLessons}
                  onChange={(e) => setWkLessons(e.target.value)}
                  placeholder="What realistic adjustment will make next week calmer?"
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                  Upcoming priorities for next week
                </label>
                <textarea
                  rows={2}
                  value={wkNextPriorities}
                  onChange={(e) => setWkNextPriorities(e.target.value)}
                  placeholder="Top 1-3 focus outcomes for next week..."
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
                />
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center gap-2 rounded-lg border border-[#8976da] bg-[#8170d4] px-4 py-2 text-[12px] font-medium text-white cursor-pointer"
              >
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save weekly review
              </button>
            </form>
          </div>

          {/* Right Column: Live Goal & Milestone Recalibration */}
          <GoalCalibrationSidebar
            goals={data.goals}
            milestones={data.milestones}
            isPending={isPending}
            onFeedback={setFeedback}
          />
        </div>
      )}

      {/* TAB 2: MONTHLY REVIEW */}
      {tab === "monthly" && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--panel)] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (reviewMonth === 1) {
                      setReviewMonth(12);
                      setReviewYear((y) => y - 1);
                    } else {
                      setReviewMonth((m) => m - 1);
                    }
                  }}
                  className="p-1 rounded border border-[var(--line)] cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-[13px] font-medium">
                  {MONTH_NAMES[reviewMonth - 1]} {reviewYear}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (reviewMonth === 12) {
                      setReviewMonth(1);
                      setReviewYear((y) => y + 1);
                    } else {
                      setReviewMonth((m) => m + 1);
                    }
                  }}
                  className="p-1 rounded border border-[var(--line)] cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              {existingMonthly && (
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">
                  Saved
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-3">
                <div className="text-[9px] uppercase text-[var(--dim)]">
                  GOAL PROGRESS
                </div>
                <div className="text-[18px] font-medium mt-1 text-[#b4a7ff]">
                  {monthlyComputed.overallGoalProgress}%
                </div>
              </div>
              <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-3">
                <div className="text-[9px] uppercase text-[var(--dim)]">
                  MILESTONES DONE
                </div>
                <div className="text-[18px] font-medium mt-1 text-emerald-300">
                  {monthlyComputed.milestonesCompletedCount}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-3">
                <div className="text-[9px] uppercase text-[var(--dim)]">
                  TASKS DONE
                </div>
                <div className="text-[18px] font-medium mt-1">
                  {monthlyComputed.completedTasksCount}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-3">
                <div className="text-[9px] uppercase text-[var(--dim)]">
                  HABIT RATE
                </div>
                <div className="text-[18px] font-medium mt-1">
                  {monthlyComputed.habitConsistencyPct}%
                </div>
              </div>
              <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-3">
                <div className="text-[9px] uppercase text-[var(--dim)]">
                  FOCUS HOURS
                </div>
                <div className="text-[18px] font-medium mt-1">
                  {Math.round((monthlyComputed.focusMinutes / 60) * 10) / 10}h
                </div>
              </div>
            </div>

            <form
              onSubmit={handleSaveMonthly}
              className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-5 space-y-3.5"
            >
              <div>
                <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                  Major achievements against 2027 goals
                </label>
                <textarea
                  rows={2}
                  value={moAchievements}
                  onChange={(e) => setMoAchievements(e.target.value)}
                  placeholder="Key milestones and outcomes completed this month..."
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                  Areas requiring improvement
                </label>
                <textarea
                  rows={2}
                  value={moImprovements}
                  onChange={(e) => setMoImprovements(e.target.value)}
                  placeholder="Systems, habits, or focus habits to tighten..."
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                  Goals to pause, re-scope, or archive
                </label>
                <textarea
                  rows={2}
                  value={moReconsider}
                  onChange={(e) => setMoReconsider(e.target.value)}
                  placeholder="Which goals no longer deserve active energy? Adjust them directly on the right..."
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                  Next month&apos;s anchor priorities
                </label>
                <textarea
                  rows={2}
                  value={moNextPriorities}
                  onChange={(e) => setMoNextPriorities(e.target.value)}
                  placeholder="What defines success next month?"
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
                />
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center gap-2 rounded-lg border border-[#8976da] bg-[#8170d4] px-4 py-2 text-[12px] font-medium text-white cursor-pointer"
              >
                {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save monthly review
              </button>
            </form>
          </div>

          <GoalCalibrationSidebar
            goals={data.goals}
            milestones={data.milestones}
            isPending={isPending}
            onFeedback={setFeedback}
          />
        </div>
      )}

      {/* TAB 3: REVIEW HISTORY */}
      {tab === "history" && (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3">
            <h3 className="text-[14px] font-medium m-0">
              Completed Weekly Reviews ({data.weeklyReviews.length})
            </h3>
            {data.weeklyReviews.length === 0 ? (
              <p className="text-[12px] text-[var(--muted)] m-0">
                No weekly reviews recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {data.weeklyReviews.map((rev) => (
                  <button
                    key={rev.id}
                    type="button"
                    onClick={() => {
                      setWeekStartIso(rev.week_start_date);
                      setTab("weekly");
                    }}
                    className="w-full text-left rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3 hover:border-[#8976da] cursor-pointer"
                  >
                    <div className="flex justify-between text-[12px] font-medium">
                      <span>Week of {rev.week_start_date}</span>
                      <span className="text-[#b4a7ff]">Revisit →</span>
                    </div>
                    {rev.achievements && (
                      <p className="text-[11px] text-[var(--muted)] line-clamp-2 m-0 mt-1">
                        {rev.achievements}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3">
            <h3 className="text-[14px] font-medium m-0">
              Completed Monthly Reviews ({data.monthlyReviews.length})
            </h3>
            {data.monthlyReviews.length === 0 ? (
              <p className="text-[12px] text-[var(--muted)] m-0">
                No monthly reviews recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {data.monthlyReviews.map((rev) => (
                  <button
                    key={rev.id}
                    type="button"
                    onClick={() => {
                      setReviewYear(rev.year);
                      setReviewMonth(rev.month);
                      setTab("monthly");
                    }}
                    className="w-full text-left rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3 hover:border-[#8976da] cursor-pointer"
                  >
                    <div className="flex justify-between text-[12px] font-medium">
                      <span>
                        {MONTH_NAMES[rev.month - 1]} {rev.year}
                      </span>
                      <span className="text-[#b4a7ff]">Revisit →</span>
                    </div>
                    {rev.achievements && (
                      <p className="text-[11px] text-[var(--muted)] line-clamp-2 m-0 mt-1">
                        {rev.achievements}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function GoalCalibrationSidebar({
  goals,
  milestones,
  isPending,
  onFeedback,
}: {
  goals: ReviewsWorkspaceData["goals"];
  milestones: ReviewsWorkspaceData["milestones"];
  isPending: boolean;
  onFeedback: (msg: string) => void;
}) {
  const [, startTransition] = useTransition();

  return (
    <aside className="lg:col-span-5 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3 h-fit">
      <div>
        <h3 className="text-[14px] font-medium m-0">
          Goal &amp; milestone calibration
        </h3>
        <p className="text-[11px] text-[var(--muted)] m-0">
          Adjust priorities, shift deadlines, pause, or archive goals right from your review.
        </p>
      </div>

      {goals.length === 0 ? (
        <p className="text-[12px] text-[var(--muted)] m-0">
          No active goals to calibrate yet.
        </p>
      ) : (
        <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
          {goals.map((goal) => {
            const goalMs = milestones.filter((m) => m.goal_id === goal.id);
            const isPaused = goal.status === "paused";

            return (
              <div
                key={goal.id}
                className="rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[12px] font-medium">{goal.title}</div>
                    <div className="text-[10px] text-[#b4a7ff]">
                      {Math.round(Number(goal.progress ?? 0))}% ·{" "}
                      {goal.status.replace("_", " ")}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={isPending}
                      title={isPaused ? "Resume goal" : "Pause goal"}
                      onClick={() =>
                        startTransition(async () => {
                          await quickAdjustGoalFromReviewAction({
                            goalId: goal.id,
                            status: isPaused ? "in_progress" : "paused",
                          });
                          onFeedback(
                            `${isPaused ? "Resumed" : "Paused"} "${goal.title}".`
                          );
                        })
                      }
                      className="p-1 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                    >
                      {isPaused ? (
                        <Play className="h-3.5 w-3.5" />
                      ) : (
                        <Pause className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      title="Archive irrelevant goal"
                      onClick={() =>
                        startTransition(async () => {
                          await quickAdjustGoalFromReviewAction({
                            goalId: goal.id,
                            isArchived: true,
                          });
                          onFeedback(`Archived "${goal.title}".`);
                        })
                      }
                      className="p-1 text-[var(--muted)] hover:text-amber-300 cursor-pointer"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={goal.priority}
                    aria-label="Adjust goal priority"
                    onChange={(e) =>
                      startTransition(async () => {
                        await quickAdjustGoalFromReviewAction({
                          goalId: goal.id,
                          priority: e.target.value as PriorityLevel,
                        });
                      })
                    }
                    className="rounded border border-[var(--line)] bg-[var(--panel)] px-2 py-1 text-[11px]"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>

                  <input
                    type="date"
                    defaultValue={goal.target_date ?? ""}
                    aria-label="Modify goal deadline"
                    onBlur={(e) => {
                      const nextDate = e.target.value || null;
                      if (nextDate !== (goal.target_date ?? null)) {
                        startTransition(async () => {
                          await quickAdjustGoalFromReviewAction({
                            goalId: goal.id,
                            targetDate: nextDate,
                          });
                          onFeedback(`Updated deadline for "${goal.title}".`);
                        });
                      }
                    }}
                    className="rounded border border-[var(--line)] bg-[var(--panel)] px-2 py-1 text-[11px]"
                  />
                </div>

                {goalMs.length > 0 && (
                  <div className="pt-2 border-t border-[var(--line)] space-y-1">
                    {goalMs.slice(0, 4).map((ms) => (
                      <div
                        key={ms.id}
                        className="flex items-center justify-between gap-2 text-[11px]"
                      >
                        <span className="truncate text-[var(--muted)]">
                          ↳ {ms.title}
                        </span>
                        <select
                          value={ms.status}
                          aria-label="Update milestone status"
                          onChange={(e) =>
                            startTransition(async () => {
                              await quickAdjustMilestoneFromReviewAction({
                                milestoneId: ms.id,
                                status: e.target.value as MilestoneStatus,
                              });
                            })
                          }
                          className="rounded border border-[var(--line)] bg-[var(--panel)] px-1.5 py-0.5 text-[10px]"
                        >
                          <option value="not_started">Open</option>
                          <option value="in_progress">Active</option>
                          <option value="completed">Done</option>
                          <option value="paused">Paused</option>
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
