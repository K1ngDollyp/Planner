import "server-only";
import { connection } from "next/server";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getTodayInTimezone, getWeekStartIso } from "@/lib/domain/dates";
import type {
  FocusSession,
  Goal,
  Habit,
  HabitLog,
  Milestone,
  MonthlyReviewRecord,
  Profile,
  Task,
  WeeklyReviewRecord,
} from "@/types/database";

export interface ReviewsWorkspaceData {
  isSupabaseConfigured: boolean;
  isAuthenticated: boolean;
  userEmail: string | null;
  profile: Profile | null;
  todayIso: string;
  currentWeekStartIso: string;
  goals: Goal[];
  milestones: Milestone[];
  tasks: Array<
    Pick<
      Task,
      | "id"
      | "title"
      | "status"
      | "priority"
      | "is_top_priority"
      | "scheduled_date"
      | "completed_at"
    >
  >;
  habits: Habit[];
  habitLogs: HabitLog[];
  focusSessions: FocusSession[];
  weeklyReviews: WeeklyReviewRecord[];
  monthlyReviews: MonthlyReviewRecord[];
}

export async function getReviewsWorkspaceData(): Promise<ReviewsWorkspaceData> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  const fallbackToday = getTodayInTimezone("Africa/Lagos");
  const fallbackWeekStart = getWeekStartIso(fallbackToday, 1);

  if (!isConfigured) {
    return {
      isSupabaseConfigured: false,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      todayIso: fallbackToday,
      currentWeekStartIso: fallbackWeekStart,
      goals: [],
      milestones: [],
      tasks: [],
      habits: [],
      habitLogs: [],
      focusSessions: [],
      weeklyReviews: [],
      monthlyReviews: [],
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        isSupabaseConfigured: true,
        isAuthenticated: false,
        userEmail: null,
        profile: null,
        todayIso: fallbackToday,
        currentWeekStartIso: fallbackWeekStart,
        goals: [],
        milestones: [],
        tasks: [],
        habits: [],
        habitLogs: [],
        focusSessions: [],
        weeklyReviews: [],
        monthlyReviews: [],
      };
    }

    const { data: profileRow } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    const profile = (profileRow as Profile | null) ?? null;
    const todayIso = getTodayInTimezone(profile?.timezone ?? "Africa/Lagos");
    const currentWeekStartIso = getWeekStartIso(
      todayIso,
      profile?.week_start ?? 1
    );

    const [
      goalsRes,
      milestonesRes,
      tasksRes,
      habitsRes,
      habitLogsRes,
      focusRes,
      weeklyRes,
      monthlyRes,
    ] = await Promise.all([
      supabase
        .from("goals")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_archived", false)
        .order("priority", { ascending: true }),
      supabase
        .from("milestones")
        .select("*")
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("tasks")
        .select(
          "id, title, status, priority, is_top_priority, scheduled_date, completed_at"
        )
        .eq("user_id", user.id),
      supabase.from("habits").select("*").eq("user_id", user.id),
      supabase
        .from("habit_logs")
        .select("*")
        .eq("user_id", user.id)
        .limit(1000),
      supabase
        .from("focus_sessions")
        .select("*")
        .eq("user_id", user.id)
        .limit(500),
      supabase
        .from("weekly_reviews")
        .select("*")
        .eq("user_id", user.id)
        .order("week_start_date", { ascending: false }),
      supabase
        .from("monthly_reviews")
        .select("*")
        .eq("user_id", user.id)
        .order("year", { ascending: false })
        .order("month", { ascending: false }),
    ]);

    return {
      isSupabaseConfigured: true,
      isAuthenticated: true,
      userEmail: user.email ?? null,
      profile,
      todayIso,
      currentWeekStartIso,
      goals: (goalsRes.data as Goal[]) ?? [],
      milestones: (milestonesRes.data as Milestone[]) ?? [],
      tasks: (tasksRes.data as ReviewsWorkspaceData["tasks"]) ?? [],
      habits: ((habitsRes.data as Habit[]) ?? []).map((h) => ({
        ...h,
        days_of_week: Array.isArray(h.days_of_week) ? h.days_of_week : [],
      })),
      habitLogs: (habitLogsRes.data as HabitLog[]) ?? [],
      focusSessions: (focusRes.data as FocusSession[]) ?? [],
      weeklyReviews: (weeklyRes.data as WeeklyReviewRecord[]) ?? [],
      monthlyReviews: (monthlyRes.data as MonthlyReviewRecord[]) ?? [],
    };
  } catch {
    return {
      isSupabaseConfigured: isConfigured,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      todayIso: fallbackToday,
      currentWeekStartIso: fallbackWeekStart,
      goals: [],
      milestones: [],
      tasks: [],
      habits: [],
      habitLogs: [],
      focusSessions: [],
      weeklyReviews: [],
      monthlyReviews: [],
    };
  }
}
