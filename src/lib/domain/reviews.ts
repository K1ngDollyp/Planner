import type {
  FocusSession,
  Goal,
  Habit,
  HabitLog,
  Milestone,
  Task,
} from "@/types/database";
import { addDaysIso } from "./dates.ts";
import { isHabitScheduledOnDate } from "./habits.ts";
import { summarizeGoalsProgress } from "./progress.ts";

export interface ComputedWeeklySummary {
  weekStartIso: string;
  weekEndIso: string;
  completedTasksCount: number;
  uncompletedTasksCount: number;
  completedPriorityTitles: string[];
  uncompletedPriorityTitles: string[];
  overallGoalProgress: number;
  needsAttentionGoalsCount: number;
  habitConsistencyPct: number;
  focusMinutes: number;
  focusSessionsCount: number;
}

export function computeWeeklyReviewSummary(params: {
  weekStartIso: string;
  tasks: Array<
    Pick<
      Task,
      | "title"
      | "status"
      | "priority"
      | "is_top_priority"
      | "scheduled_date"
      | "completed_at"
    >
  >;
  goals: Array<Pick<Goal, "status" | "progress" | "is_archived">>;
  habits: Array<
    Pick<
      Habit,
      | "id"
      | "frequency_type"
      | "days_of_week"
      | "start_date"
      | "is_paused"
      | "is_archived"
    >
  >;
  habitLogs: Array<Pick<HabitLog, "habit_id" | "log_date" | "completed">>;
  focusSessions: Array<
    Pick<FocusSession, "mode" | "actual_minutes" | "status" | "started_at">
  >;
}): ComputedWeeklySummary {
  const { weekStartIso, tasks, goals, habits, habitLogs, focusSessions } = params;
  const weekEndIso = addDaysIso(weekStartIso, 6);

  const inWeekTasks = tasks.filter((t) => {
    if (t.status === "cancelled") return false;
    const completedDate = t.completed_at ? t.completed_at.slice(0, 10) : null;
    if (completedDate && completedDate >= weekStartIso && completedDate <= weekEndIso) {
      return true;
    }
    return Boolean(
      t.scheduled_date &&
        t.scheduled_date >= weekStartIso &&
        t.scheduled_date <= weekEndIso
    );
  });

  const completedTasks = inWeekTasks.filter((t) => t.status === "completed");
  const uncompletedTasks = inWeekTasks.filter((t) => t.status !== "completed");

  const isKeyPriority = (t: (typeof inWeekTasks)[number]) =>
    t.is_top_priority || t.priority === "critical" || t.priority === "high";

  const completedPriorityTitles = completedTasks
    .filter(isKeyPriority)
    .map((t) => t.title)
    .slice(0, 10);

  const uncompletedPriorityTitles = uncompletedTasks
    .filter(isKeyPriority)
    .map((t) => t.title)
    .slice(0, 10);

  const goalStats = summarizeGoalsProgress(goals);

  // Habit consistency across the 7 days
  let expectedChecks = 0;
  let actualChecks = 0;
  const logLookup = new Set(
    habitLogs
      .filter((l) => l.completed && l.log_date >= weekStartIso && l.log_date <= weekEndIso)
      .map((l) => `${l.habit_id}:${l.log_date}`)
  );

  for (const h of habits) {
    if (h.is_archived || h.is_paused) continue;
    for (let i = 0; i < 7; i++) {
      const d = addDaysIso(weekStartIso, i);
      if (isHabitScheduledOnDate(h, d)) {
        expectedChecks++;
        if (logLookup.has(`${h.id}:${d}`)) actualChecks++;
      }
    }
  }

  const habitConsistencyPct =
    expectedChecks > 0
      ? Math.min(100, Math.round((actualChecks / expectedChecks) * 100))
      : 0;

  let focusMinutes = 0;
  let focusSessionsCount = 0;
  for (const s of focusSessions) {
    if (s.status !== "completed") continue;
    if (s.mode !== "pomodoro" && s.mode !== "custom") continue;
    const d = s.started_at.slice(0, 10);
    if (d >= weekStartIso && d <= weekEndIso) {
      focusMinutes += Number(s.actual_minutes ?? 0);
      focusSessionsCount++;
    }
  }

  return {
    weekStartIso,
    weekEndIso,
    completedTasksCount: completedTasks.length,
    uncompletedTasksCount: uncompletedTasks.length,
    completedPriorityTitles,
    uncompletedPriorityTitles,
    overallGoalProgress: goalStats.overallProgress,
    needsAttentionGoalsCount: goalStats.needsAttention,
    habitConsistencyPct,
    focusMinutes,
    focusSessionsCount,
  };
}

export interface ComputedMonthlySummary {
  year: number;
  month: number;
  completedTasksCount: number;
  openScheduledTasksCount: number;
  milestonesCompletedCount: number;
  overallGoalProgress: number;
  habitConsistencyPct: number;
  focusMinutes: number;
  focusSessionsCount: number;
}

export function computeMonthlyReviewSummary(params: {
  year: number;
  month: number;
  tasks: Array<
    Pick<Task, "status" | "scheduled_date" | "completed_at">
  >;
  goals: Array<Pick<Goal, "status" | "progress" | "is_archived">>;
  milestones: Array<Pick<Milestone, "status" | "completed_at" | "target_date">>;
  habits: Array<
    Pick<
      Habit,
      | "id"
      | "frequency_type"
      | "days_of_week"
      | "start_date"
      | "is_paused"
      | "is_archived"
    >
  >;
  habitLogs: Array<Pick<HabitLog, "habit_id" | "log_date" | "completed">>;
  focusSessions: Array<
    Pick<FocusSession, "mode" | "actual_minutes" | "status" | "started_at">
  >;
}): ComputedMonthlySummary {
  const { year, month, tasks, goals, milestones, habits, habitLogs, focusSessions } =
    params;
  const prefix = `${year}-${String(month).padStart(2, "0")}`;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const completedTasksCount = tasks.filter((t) => {
    if (t.status !== "completed") return false;
    const compDate = t.completed_at?.slice(0, 7);
    const schedDate = t.scheduled_date?.slice(0, 7);
    return compDate === prefix || (!compDate && schedDate === prefix);
  }).length;

  const openScheduledTasksCount = tasks.filter(
    (t) =>
      t.status !== "completed" &&
      t.status !== "cancelled" &&
      t.scheduled_date?.startsWith(prefix)
  ).length;

  const milestonesCompletedCount = milestones.filter(
    (m) =>
      m.status === "completed" &&
      (m.completed_at?.startsWith(prefix) || m.target_date?.startsWith(prefix))
  ).length;

  const goalStats = summarizeGoalsProgress(goals);

  let expectedChecks = 0;
  let actualChecks = 0;
  const logLookup = new Set(
    habitLogs
      .filter((l) => l.completed && l.log_date.startsWith(prefix))
      .map((l) => `${l.habit_id}:${l.log_date}`)
  );

  for (const h of habits) {
    if (h.is_archived || h.is_paused) continue;
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${prefix}-${String(day).padStart(2, "0")}`;
      if (isHabitScheduledOnDate(h, iso)) {
        expectedChecks++;
        if (logLookup.has(`${h.id}:${iso}`)) actualChecks++;
      }
    }
  }

  const habitConsistencyPct =
    expectedChecks > 0
      ? Math.min(100, Math.round((actualChecks / expectedChecks) * 100))
      : 0;

  let focusMinutes = 0;
  let focusSessionsCount = 0;
  for (const s of focusSessions) {
    if (s.status !== "completed") continue;
    if (s.mode !== "pomodoro" && s.mode !== "custom") continue;
    if (s.started_at.startsWith(prefix)) {
      focusMinutes += Number(s.actual_minutes ?? 0);
      focusSessionsCount++;
    }
  }

  return {
    year,
    month,
    completedTasksCount,
    openScheduledTasksCount,
    milestonesCompletedCount,
    overallGoalProgress: goalStats.overallProgress,
    habitConsistencyPct,
    focusMinutes,
    focusSessionsCount,
  };
}
