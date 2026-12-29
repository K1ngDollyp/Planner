import type { FocusSession } from "@/types/database";
import { addDaysIso, getWeekStartIso } from "./dates.ts";

export interface FocusAnalyticsSummary {
  dailyMinutes: number;
  weeklyMinutes: number;
  monthlyMinutes: number;
  completedSessionsCount: number;
  byGoal: Array<{ goalId: string; minutes: number; sessions: number }>;
  last7Days: Array<{ date: string; minutes: number }>;
}

/**
 * Single source of truth for focus session aggregation.
 * Counts completed focus blocks ('pomodoro' and 'custom') toward deep-work focus duration,
 * excluding short_break and long_break from work-duration totals.
 */
export function summarizeFocusSessions(params: {
  sessions: Array<
    Pick<
      FocusSession,
      | "goal_id"
      | "mode"
      | "actual_minutes"
      | "status"
      | "started_at"
    >
  >;
  todayIso: string;
  weekStart?: number;
}): FocusAnalyticsSummary {
  const { sessions, todayIso, weekStart = 1 } = params;
  const weekStartIso = getWeekStartIso(todayIso, weekStart);
  const monthPrefix = todayIso.slice(0, 7); // YYYY-MM

  let dailyMinutes = 0;
  let weeklyMinutes = 0;
  let monthlyMinutes = 0;
  let completedSessionsCount = 0;

  const byGoalMap = new Map<string, { minutes: number; sessions: number }>();
  const byDateMap = new Map<string, number>();

  for (const s of sessions) {
    if (s.status !== "completed") continue;
    const isWorkBlock = s.mode === "pomodoro" || s.mode === "custom";
    if (!isWorkBlock) continue;

    const mins = Math.max(0, Number(s.actual_minutes ?? 0));
    const dateIso = s.started_at.slice(0, 10);

    completedSessionsCount++;
    byDateMap.set(dateIso, (byDateMap.get(dateIso) ?? 0) + mins);

    if (dateIso === todayIso) dailyMinutes += mins;
    if (dateIso >= weekStartIso && dateIso <= addDaysIso(weekStartIso, 6)) {
      weeklyMinutes += mins;
    }
    if (dateIso.startsWith(monthPrefix)) {
      monthlyMinutes += mins;
    }

    if (s.goal_id) {
      const current = byGoalMap.get(s.goal_id) ?? { minutes: 0, sessions: 0 };
      current.minutes += mins;
      current.sessions += 1;
      byGoalMap.set(s.goal_id, current);
    }
  }

  const byGoal = Array.from(byGoalMap.entries())
    .map(([goalId, stats]) => ({
      goalId,
      minutes: stats.minutes,
      sessions: stats.sessions,
    }))
    .sort((a, b) => b.minutes - a.minutes);

  const last7Days = Array.from({ length: 7 }, (_, idx) => {
    const d = addDaysIso(todayIso, -(6 - idx));
    return {
      date: d,
      minutes: byDateMap.get(d) ?? 0,
    };
  });

  return {
    dailyMinutes,
    weeklyMinutes,
    monthlyMinutes,
    completedSessionsCount,
    byGoal,
    last7Days,
  };
}
