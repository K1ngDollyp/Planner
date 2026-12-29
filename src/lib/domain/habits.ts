import type { Habit, HabitLog } from "@/types/database";
import { addDaysIso, getDayOfWeek, getWeekStartIso } from "./dates.ts";

/**
 * Determines whether a habit is scheduled on a given ISO date.
 * For 'weekly' target habits without fixed weekdays, every day on/after start_date is eligible.
 */
export function isHabitScheduledOnDate(
  habit: Pick<
    Habit,
    "frequency_type" | "days_of_week" | "start_date" | "is_paused" | "is_archived"
  >,
  isoDate: string
): boolean {
  if (habit.is_paused || habit.is_archived) return false;
  if (habit.start_date && isoDate < habit.start_date) return false;

  const dow = getDayOfWeek(isoDate);

  switch (habit.frequency_type) {
    case "daily":
      return true;
    case "weekdays":
      if (habit.days_of_week && habit.days_of_week.length > 0) {
        return habit.days_of_week.includes(dow);
      }
      return dow >= 1 && dow <= 5;
    case "custom":
      if (habit.days_of_week && habit.days_of_week.length > 0) {
        return habit.days_of_week.includes(dow);
      }
      return true;
    case "weekly":
      return true;
    default:
      return true;
  }
}

export interface HabitConsistencySummary {
  consistencyRate30d: number;
  consistencyRatePrev30d: number;
  trendDelta: number;
  completedLast30d: number;
  expectedLast30d: number;
  completedThisWeek: number;
  weeklyTarget: number;
  currentStreak: number;
}

/**
 * Single source of truth for habit consistency (primary measure) and optional streak.
 */
export function calculateHabitConsistency(params: {
  habit: Pick<
    Habit,
    | "id"
    | "frequency_type"
    | "target_frequency"
    | "days_of_week"
    | "start_date"
    | "is_paused"
    | "is_archived"
  >;
  logs: Array<Pick<HabitLog, "log_date" | "completed">>;
  todayIso: string;
  weekStart?: number;
}): HabitConsistencySummary {
  const { habit, logs, todayIso, weekStart = 1 } = params;
  const completedDates = new Set(
    logs.filter((l) => l.completed).map((l) => l.log_date)
  );

  // Weekly target calculation
  const weeklyTarget =
    habit.frequency_type === "daily"
      ? 7
      : habit.frequency_type === "weekdays"
      ? habit.days_of_week.length > 0
        ? habit.days_of_week.length
        : 5
      : habit.frequency_type === "custom" && habit.days_of_week.length > 0
      ? habit.days_of_week.length
      : Math.min(7, Math.max(1, habit.target_frequency || 1));

  const currentWeekStart = getWeekStartIso(todayIso, weekStart);
  let completedThisWeek = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDaysIso(currentWeekStart, i);
    if (completedDates.has(d)) completedThisWeek++;
  }

  // Rolling 30-day window consistency vs previous 30-day window
  const windowRate = (endIso: string, daysCount: number) => {
    let completed = 0;
    let expected = 0;

    if (habit.frequency_type === "weekly" && habit.days_of_week.length === 0) {
      // Weekly target quota across the window
      let eligibleDays = 0;
      for (let i = 0; i < daysCount; i++) {
        const d = addDaysIso(endIso, -i);
        if (!habit.start_date || d >= habit.start_date) {
          eligibleDays++;
          if (completedDates.has(d)) completed++;
        }
      }
      expected = Math.round((eligibleDays / 7) * weeklyTarget);
    } else {
      for (let i = 0; i < daysCount; i++) {
        const d = addDaysIso(endIso, -i);
        if (
          isHabitScheduledOnDate(
            { ...habit, is_paused: false, is_archived: false },
            d
          )
        ) {
          expected++;
          if (completedDates.has(d)) completed++;
        }
      }
    }

    const rate =
      expected > 0
        ? Math.min(100, Math.round((completed / expected) * 100))
        : 0;
    return { completed, expected, rate };
  };

  const current30 = windowRate(todayIso, 30);
  const prev30 = windowRate(addDaysIso(todayIso, -30), 30);

  // Optional streak (consecutive scheduled days completed up to today or yesterday)
  let currentStreak = 0;
  for (let i = 0; i < 366; i++) {
    const d = addDaysIso(todayIso, -i);
    if (habit.start_date && d < habit.start_date) break;
    const scheduled = isHabitScheduledOnDate(
      { ...habit, is_paused: false, is_archived: false },
      d
    );
    if (!scheduled) continue;

    if (completedDates.has(d)) {
      currentStreak++;
    } else if (i === 0) {
      // Allow today to still be open without breaking yesterday's streak
      continue;
    } else {
      break;
    }
  }

  return {
    consistencyRate30d: current30.rate,
    consistencyRatePrev30d: prev30.rate,
    trendDelta: current30.rate - prev30.rate,
    completedLast30d: current30.completed,
    expectedLast30d: current30.expected,
    completedThisWeek,
    weeklyTarget,
    currentStreak,
  };
}
