import type {
  FocusSession,
  Goal,
  Habit,
  HabitLog,
  LifeCategory,
  Milestone,
  Project,
  Task,
} from "@/types/database";
import { addDaysIso, formatShortDateLabel } from "./dates.ts";
import { isHabitScheduledOnDate } from "./habits.ts";

export interface AnalyticsSnapshot {
  rangeStartIso: string;
  rangeEndIso: string;
  annual: {
    goalsCreated: number;
    goalsCompleted: number;
    goalsInProgress: number;
    milestonesTotal: number;
    milestonesCompleted: number;
    milestoneCompletionPct: number;
  };
  rangeSummary: {
    tasksPlanned: number;
    tasksCompleted: number;
    tasksPostponed: number;
    habitConsistencyPct: number;
    focusMinutes: number;
    focusSessionsCount: number;
    activeProjectsCount: number;
    projectCompletionPct: number;
  };
  goalProgressSeries: Array<{
    id: string;
    title: string;
    progress: number;
    status: string;
    startDate: string;
    targetDate: string;
  }>;
  categoryPerformanceSeries: Array<{
    category: string;
    avgProgress: number;
    completedGoals: number;
    totalGoals: number;
  }>;
  priorityProgressSeries: Array<{
    priority: string;
    planned: number;
    completed: number;
  }>;
  activityTrendSeries: Array<{
    label: string;
    dateKey: string;
    plannedTasks: number;
    completedTasks: number;
    focusMinutes: number;
  }>;
  habitHeatmap: Array<{
    date: string;
    completed: number;
    scheduled: number;
    ratio: number;
  }>;
}

/**
 * Pure analytics engine computed strictly from actual database records.
 * Explicitly separates planned work from completed work across any date range.
 */
export function buildAnalyticsSnapshot(params: {
  rangeStartIso: string;
  rangeEndIso: string;
  categories: Array<Pick<LifeCategory, "id" | "name">>;
  goals: Array<
    Pick<
      Goal,
      | "id"
      | "category_id"
      | "title"
      | "status"
      | "priority"
      | "progress"
      | "start_date"
      | "target_date"
      | "is_archived"
    >
  >;
  milestones: Array<Pick<Milestone, "id" | "status">>;
  projects: Array<Pick<Project, "id" | "status">>;
  tasks: Array<
    Pick<
      Task,
      | "id"
      | "project_id"
      | "priority"
      | "status"
      | "scheduled_date"
      | "completed_at"
      | "rescheduled_count"
    >
  >;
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
}): AnalyticsSnapshot {
  const {
    rangeStartIso,
    rangeEndIso,
    categories,
    goals,
    milestones,
    projects,
    tasks,
    habits,
    habitLogs,
    focusSessions,
  } = params;

  const unarchivedGoals = goals.filter((g) => !g.is_archived);
  const activeMilestones = milestones.filter((m) => m.status !== "paused");
  const milestonesCompleted = activeMilestones.filter(
    (m) => m.status === "completed"
  ).length;

  const annual = {
    goalsCreated: unarchivedGoals.length,
    goalsCompleted: unarchivedGoals.filter((g) => g.status === "completed")
      .length,
    goalsInProgress: unarchivedGoals.filter((g) =>
      ["in_progress", "on_track", "needs_attention", "at_risk"].includes(
        g.status
      )
    ).length,
    milestonesTotal: activeMilestones.length,
    milestonesCompleted,
    milestoneCompletionPct:
      activeMilestones.length > 0
        ? Math.round((milestonesCompleted / activeMilestones.length) * 100)
        : 0,
  };

  // Range tasks: distinguish planned (scheduled within range) vs completed (completed within range)
  const nonCancelledTasks = tasks.filter((t) => t.status !== "cancelled");

  const plannedInRange = nonCancelledTasks.filter(
    (t) =>
      Boolean(
        t.scheduled_date &&
          t.scheduled_date >= rangeStartIso &&
          t.scheduled_date <= rangeEndIso
      )
  );

  const completedInRange = nonCancelledTasks.filter((t) => {
    if (t.status !== "completed") return false;
    const compIso = t.completed_at?.slice(0, 10) ?? t.scheduled_date;
    return Boolean(compIso && compIso >= rangeStartIso && compIso <= rangeEndIso);
  });

  const tasksPostponed = plannedInRange.filter(
    (t) => Number(t.rescheduled_count ?? 0) > 0
  ).length;

  // Focus sessions in range
  let focusMinutes = 0;
  let focusSessionsCount = 0;
  const focusByDay = new Map<string, number>();

  for (const s of focusSessions) {
    if (s.status !== "completed") continue;
    if (s.mode !== "pomodoro" && s.mode !== "custom") continue;
    const dayIso = s.started_at.slice(0, 10);
    if (dayIso >= rangeStartIso && dayIso <= rangeEndIso) {
      const mins = Number(s.actual_minutes ?? 0);
      focusMinutes += mins;
      focusSessionsCount++;
      focusByDay.set(dayIso, (focusByDay.get(dayIso) ?? 0) + mins);
    }
  }

  // Projects progress
  const activeProjects = projects.filter((p) => p.status !== "archived");
  const projectLinkedTasks = nonCancelledTasks.filter((t) =>
    Boolean(t.project_id)
  );
  const projectDoneTasks = projectLinkedTasks.filter(
    (t) => t.status === "completed"
  ).length;
  const projectCompletionPct =
    projectLinkedTasks.length > 0
      ? Math.round((projectDoneTasks / projectLinkedTasks.length) * 100)
      : 0;

  // Enumerate days in range (capped at 366 days for safety)
  const rangeDates: string[] = [];
  let cursor = rangeStartIso;
  let guard = 0;
  while (cursor <= rangeEndIso && guard < 366) {
    rangeDates.push(cursor);
    cursor = addDaysIso(cursor, 1);
    guard++;
  }

  // Habit heatmap & consistency in range
  const activeHabits = habits.filter((h) => !h.is_archived && !h.is_paused);
  const logSet = new Set(
    habitLogs
      .filter((l) => l.completed)
      .map((l) => `${l.habit_id}:${l.log_date}`)
  );

  let totalScheduledHabitChecks = 0;
  let totalCompletedHabitChecks = 0;

  const habitHeatmap = rangeDates.map((iso) => {
    let scheduled = 0;
    let completed = 0;
    for (const h of activeHabits) {
      if (isHabitScheduledOnDate(h, iso)) {
        scheduled++;
        if (logSet.has(`${h.id}:${iso}`)) {
          completed++;
        }
      }
    }
    totalScheduledHabitChecks += scheduled;
    totalCompletedHabitChecks += completed;
    return {
      date: iso,
      completed,
      scheduled,
      ratio: scheduled > 0 ? completed / scheduled : 0,
    };
  });

  const habitConsistencyPct =
    totalScheduledHabitChecks > 0
      ? Math.min(
          100,
          Math.round(
            (totalCompletedHabitChecks / totalScheduledHabitChecks) * 100
          )
        )
      : 0;

  // Activity trend series: daily buckets if <= 45 days, monthly buckets if > 45 days
  const plannedByDay = new Map<string, number>();
  for (const t of plannedInRange) {
    if (t.scheduled_date) {
      plannedByDay.set(
        t.scheduled_date,
        (plannedByDay.get(t.scheduled_date) ?? 0) + 1
      );
    }
  }
  const completedByDay = new Map<string, number>();
  for (const t of completedInRange) {
    const compIso = t.completed_at?.slice(0, 10) ?? t.scheduled_date;
    if (compIso) {
      completedByDay.set(compIso, (completedByDay.get(compIso) ?? 0) + 1);
    }
  }

  let activityTrendSeries: AnalyticsSnapshot["activityTrendSeries"] = [];
  if (rangeDates.length <= 45) {
    activityTrendSeries = rangeDates.map((iso) => ({
      label: formatShortDateLabel(iso),
      dateKey: iso,
      plannedTasks: plannedByDay.get(iso) ?? 0,
      completedTasks: completedByDay.get(iso) ?? 0,
      focusMinutes: focusByDay.get(iso) ?? 0,
    }));
  } else {
    const monthBuckets = new Map<
      string,
      { planned: number; completed: number; focus: number }
    >();
    for (const iso of rangeDates) {
      const ym = iso.slice(0, 7);
      const bucket = monthBuckets.get(ym) ?? {
        planned: 0,
        completed: 0,
        focus: 0,
      };
      bucket.planned += plannedByDay.get(iso) ?? 0;
      bucket.completed += completedByDay.get(iso) ?? 0;
      bucket.focus += focusByDay.get(iso) ?? 0;
      monthBuckets.set(ym, bucket);
    }
    activityTrendSeries = Array.from(monthBuckets.entries()).map(
      ([ym, vals]) => ({
        label: ym,
        dateKey: ym,
        plannedTasks: vals.planned,
        completedTasks: vals.completed,
        focusMinutes: vals.focus,
      })
    );
  }

  // Goal progress & timeline series
  const goalProgressSeries = unarchivedGoals.slice(0, 12).map((g) => ({
    id: g.id,
    title: g.title.length > 26 ? `${g.title.slice(0, 25)}…` : g.title,
    progress: Math.round(Number(g.progress ?? 0)),
    status: g.status,
    startDate: g.start_date ?? "2027-01-01",
    targetDate: g.target_date ?? "2027-12-31",
  }));

  // Category performance
  const categoryPerformanceSeries = categories
    .map((cat) => {
      const catGoals = unarchivedGoals.filter((g) => g.category_id === cat.id);
      const avgProgress =
        catGoals.length > 0
          ? Math.round(
              catGoals.reduce((s, g) => s + Number(g.progress ?? 0), 0) /
                catGoals.length
            )
          : 0;
      return {
        category: cat.name,
        avgProgress,
        completedGoals: catGoals.filter((g) => g.status === "completed").length,
        totalGoals: catGoals.length,
      };
    })
    .filter((row) => row.totalGoals > 0);

  // Progress by priority
  const priorityProgressSeries = (
    ["critical", "high", "medium", "low"] as const
  ).map((prio) => ({
    priority: prio.charAt(0).toUpperCase() + prio.slice(1),
    planned: plannedInRange.filter((t) => t.priority === prio).length,
    completed: completedInRange.filter((t) => t.priority === prio).length,
  }));

  return {
    rangeStartIso,
    rangeEndIso,
    annual,
    rangeSummary: {
      tasksPlanned: plannedInRange.length,
      tasksCompleted: completedInRange.length,
      tasksPostponed,
      habitConsistencyPct,
      focusMinutes,
      focusSessionsCount,
      activeProjectsCount: activeProjects.length,
      projectCompletionPct,
    },
    goalProgressSeries,
    categoryPerformanceSeries,
    priorityProgressSeries,
    activityTrendSeries,
    habitHeatmap,
  };
}
