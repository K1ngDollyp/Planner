import type {
  Habit,
  Milestone,
  Task,
  UserPreferences,
} from "@/types/database";
import { addDaysIso, parseIsoDate } from "./dates.ts";
import { isHabitScheduledOnDate } from "./habits.ts";

export interface CandidateNotification {
  dedupeKey: string;
  title: string;
  message: string;
  notificationType:
    | "overdue_tasks"
    | "upcoming_deadline"
    | "milestone_deadline"
    | "habit_schedule"
    | "weekly_review"
    | "monthly_review";
  entityType: string | null;
  entityId: string | null;
}

/**
 * Pure, rate-limited reminder generator.
 * Consolidates alerts into calm, deduplicated digests to prevent notification fatigue.
 */
export function buildDueReminders(params: {
  todayIso: string;
  weekStartIso: string;
  preferences: Pick<
    UserPreferences,
    | "notifications_enabled"
    | "deadline_reminders"
    | "habit_reminders"
    | "review_reminders"
  > | null;
  tasks: Array<Pick<Task, "id" | "title" | "status" | "due_date">>;
  milestones: Array<
    Pick<Milestone, "id" | "title" | "status" | "target_date">
  >;
  habits: Array<
    Pick<
      Habit,
      | "id"
      | "name"
      | "frequency_type"
      | "days_of_week"
      | "start_date"
      | "is_paused"
      | "is_archived"
    >
  >;
  completedHabitIdsToday: Set<string>;
  hasWeeklyReviewForCurrentWeek: boolean;
  hasMonthlyReviewForCurrentMonth: boolean;
  existingDedupeKeys: Set<string>;
}): CandidateNotification[] {
  const {
    todayIso,
    weekStartIso,
    preferences,
    tasks,
    milestones,
    habits,
    completedHabitIdsToday,
    hasWeeklyReviewForCurrentWeek,
    hasMonthlyReviewForCurrentMonth,
    existingDedupeKeys,
  } = params;

  const prefs = preferences ?? {
    notifications_enabled: true,
    deadline_reminders: true,
    habit_reminders: true,
    review_reminders: true,
  };

  if (!prefs.notifications_enabled) return [];

  const results: CandidateNotification[] = [];
  const pushIfNew = (item: CandidateNotification) => {
    if (!existingDedupeKeys.has(item.dedupeKey)) {
      results.push(item);
    }
  };

  if (prefs.deadline_reminders) {
    // 1. Overdue tasks consolidated into a single calm daily digest
    const overdueTasks = tasks.filter(
      (t) =>
        t.status !== "completed" &&
        t.status !== "cancelled" &&
        Boolean(t.due_date && t.due_date < todayIso)
    );

    if (overdueTasks.length > 0) {
      pushIfNew({
        dedupeKey: `overdue_tasks:${todayIso}`,
        title: `${overdueTasks.length} overdue task${
          overdueTasks.length > 1 ? "s" : ""
        } need rescheduling`,
        message:
          overdueTasks.length === 1
            ? `"${overdueTasks[0]!.title}" passed its due date.`
            : `Includes "${overdueTasks[0]!.title}" and ${
                overdueTasks.length - 1
              } more.`,
        notificationType: "overdue_tasks",
        entityType: "task",
        entityId: overdueTasks[0]!.id,
      });
    }

    // 2. Upcoming task deadlines within next 2 days (max 3)
    const twoDaysOut = addDaysIso(todayIso, 2);
    const upcomingTasks = tasks
      .filter(
        (t) =>
          t.status !== "completed" &&
          t.status !== "cancelled" &&
          Boolean(
            t.due_date && t.due_date >= todayIso && t.due_date <= twoDaysOut
          )
      )
      .slice(0, 3);

    for (const t of upcomingTasks) {
      pushIfNew({
        dedupeKey: `upcoming_deadline:${t.id}:${todayIso}`,
        title: `Upcoming deadline: ${t.title}`,
        message:
          t.due_date === todayIso
            ? "Due today."
            : `Due on ${t.due_date}.`,
        notificationType: "upcoming_deadline",
        entityType: "task",
        entityId: t.id,
      });
    }

    // 3. Milestone deadlines within 7 days or overdue (max 2)
    const sevenDaysOut = addDaysIso(todayIso, 7);
    const dueMilestones = milestones
      .filter(
        (m) =>
          m.status !== "completed" &&
          m.status !== "paused" &&
          Boolean(m.target_date && m.target_date <= sevenDaysOut)
      )
      .slice(0, 2);

    for (const ms of dueMilestones) {
      const isPast = Boolean(ms.target_date && ms.target_date < todayIso);
      pushIfNew({
        dedupeKey: `milestone_deadline:${ms.id}:${todayIso}`,
        title: isPast
          ? `Milestone overdue: ${ms.title}`
          : `Milestone approaching: ${ms.title}`,
        message: `Target date: ${ms.target_date}.`,
        notificationType: "milestone_deadline",
        entityType: "milestone",
        entityId: ms.id,
      });
    }
  }

  // 4. Habit schedule digest (max 1 per day)
  if (prefs.habit_reminders) {
    const remainingHabits = habits.filter(
      (h) =>
        isHabitScheduledOnDate(h, todayIso) && !completedHabitIdsToday.has(h.id)
    );
    if (remainingHabits.length > 0) {
      pushIfNew({
        dedupeKey: `habit_schedule:${todayIso}`,
        title: `${remainingHabits.length} scheduled habit${
          remainingHabits.length > 1 ? "s" : ""
        } open today`,
        message: remainingHabits
          .slice(0, 3)
          .map((h) => h.name)
          .join(", "),
        notificationType: "habit_schedule",
        entityType: "habit",
        entityId: remainingHabits[0]!.id,
      });
    }
  }

  // 5. Weekly & Monthly Review prompts
  if (prefs.review_reminders) {
    const fifthDayOfWeek = addDaysIso(weekStartIso, 5);
    if (!hasWeeklyReviewForCurrentWeek && todayIso >= fifthDayOfWeek) {
      pushIfNew({
        dedupeKey: `weekly_review:${weekStartIso}`,
        title: "Time for your Weekly Review",
        message: `Reflect on the week of ${weekStartIso} and set next week's top priorities.`,
        notificationType: "weekly_review",
        entityType: "weekly_review",
        entityId: null,
      });
    }

    const dt = parseIsoDate(todayIso);
    const year = dt.getUTCFullYear();
    const month = dt.getUTCMonth() + 1;
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const dayNum = dt.getUTCDate();

    if (!hasMonthlyReviewForCurrentMonth && dayNum >= daysInMonth - 2) {
      const ym = `${year}-${String(month).padStart(2, "0")}`;
      pushIfNew({
        dedupeKey: `monthly_review:${ym}`,
        title: "Monthly Review window is open",
        message: `Review your ${ym} goal progress, milestones, and recalibrate priorities.`,
        notificationType: "monthly_review",
        entityType: "monthly_review",
        entityId: null,
      });
    }
  }

  return results;
}
