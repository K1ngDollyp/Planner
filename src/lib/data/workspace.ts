import "server-only";
import { connection } from "next/server";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getTodayInTimezone } from "@/lib/domain/dates";
import { summarizeGoalsProgress } from "@/lib/domain/progress";
import type {
  AnnualVision,
  Goal,
  LifeCategory,
  Profile,
  UserPreferences,
} from "@/types/database";

export interface DashboardSnapshot {
  isSupabaseConfigured: boolean;
  isAuthenticated: boolean;
  userEmail: string | null;
  profile: Profile | null;
  preferences: UserPreferences | null;
  vision: AnnualVision | null;
  categories: LifeCategory[];
  goals: Goal[];
  stats: {
    overallProgress: number;
    totalGoals: number;
    inProgressGoals: number;
    completedGoals: number;
    needsAttentionGoals: number;
    todayTasksTotal: number;
    todayTasksCompleted: number;
    todayFocusMinutes: number;
    habitsCompletedToday: number;
    habitsTotalActive: number;
  };
  todayPriorities: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
  }>;
  upcomingMilestones: Array<{
    id: string;
    title: string;
    target_date: string | null;
    status: string;
  }>;
}

const EMPTY_STATS: DashboardSnapshot["stats"] = {
  overallProgress: 0,
  totalGoals: 0,
  inProgressGoals: 0,
  completedGoals: 0,
  needsAttentionGoals: 0,
  todayTasksTotal: 0,
  todayTasksCompleted: 0,
  todayFocusMinutes: 0,
  habitsCompletedToday: 0,
  habitsTotalActive: 0,
};

export async function getDashboardSnapshot(): Promise<DashboardSnapshot> {
  await connection();
  const { isConfigured } = getSupabaseConfig();

  if (!isConfigured) {
    return {
      isSupabaseConfigured: false,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      preferences: null,
      vision: null,
      categories: [],
      goals: [],
      stats: EMPTY_STATS,
      todayPriorities: [],
      upcomingMilestones: [],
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
        preferences: null,
        vision: null,
        categories: [],
        goals: [],
        stats: EMPTY_STATS,
        todayPriorities: [],
        upcomingMilestones: [],
      };
    }

    const profileRowRes = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();
    const userTimezone =
      (profileRowRes.data as Profile | null)?.timezone ?? "Africa/Lagos";
    const todayIso = getTodayInTimezone(userTimezone);

    const [
      prefsRes,
      visionRes,
      categoriesRes,
      goalsRes,
      tasksTodayRes,
      habitsRes,
      habitLogsTodayRes,
      focusTodayRes,
      milestonesRes,
    ] = await Promise.all([
      supabase
        .from("user_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("annual_visions")
        .select("*")
        .eq("user_id", user.id)
        .eq("year", 2027)
        .maybeSingle(),
      supabase
        .from("life_categories")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_archived", false)
        .order("sort_order", { ascending: true }),
      supabase
        .from("goals")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_archived", false)
        .order("created_at", { ascending: false }),
      supabase
        .from("tasks")
        .select("id, title, status, priority, is_top_priority")
        .eq("user_id", user.id)
        .eq("scheduled_date", todayIso),
      supabase
        .from("habits")
        .select("id")
        .eq("user_id", user.id)
        .eq("is_archived", false)
        .eq("is_paused", false),
      supabase
        .from("habit_logs")
        .select("id")
        .eq("user_id", user.id)
        .eq("log_date", todayIso)
        .eq("completed", true),
      supabase
        .from("focus_sessions")
        .select("actual_minutes")
        .eq("user_id", user.id)
        .gte("started_at", `${todayIso}T00:00:00.000Z`),
      supabase
        .from("milestones")
        .select("id, title, target_date, status")
        .eq("user_id", user.id)
        .neq("status", "completed")
        .order("target_date", { ascending: true })
        .limit(4),
    ]);

    const goals = (goalsRes.data ?? []) as Goal[];
    const goalSummary = summarizeGoalsProgress(goals);
    const overallProgress = goalSummary.overallProgress;
    const inProgressGoals = goalSummary.inProgress;
    const completedGoals = goalSummary.completed;
    const needsAttentionGoals = goalSummary.needsAttention;

    const tasksToday = tasksTodayRes.data ?? [];
    const todayTasksCompleted = tasksToday.filter(
      (t) => t.status === "completed"
    ).length;
    const todayPriorities = tasksToday
      .filter((t) => t.is_top_priority || t.priority === "critical" || t.priority === "high")
      .slice(0, 3);

    const todayFocusMinutes = (focusTodayRes.data ?? []).reduce(
      (sum, row) => sum + Number(row.actual_minutes ?? 0),
      0
    );

    return {
      isSupabaseConfigured: true,
      isAuthenticated: true,
      userEmail: user.email ?? null,
      profile: (profileRowRes.data as Profile | null) ?? null,
      preferences: (prefsRes.data as UserPreferences | null) ?? null,
      vision: (visionRes.data as AnnualVision | null) ?? null,
      categories: (categoriesRes.data as LifeCategory[]) ?? [],
      goals,
      stats: {
        overallProgress,
        totalGoals: goals.length,
        inProgressGoals,
        completedGoals,
        needsAttentionGoals,
        todayTasksTotal: tasksToday.length,
        todayTasksCompleted,
        todayFocusMinutes,
        habitsCompletedToday: habitLogsTodayRes.data?.length ?? 0,
        habitsTotalActive: habitsRes.data?.length ?? 0,
      },
      todayPriorities,
      upcomingMilestones: milestonesRes.data ?? [],
    };
  } catch {
    return {
      isSupabaseConfigured: isConfigured,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      preferences: null,
      vision: null,
      categories: [],
      goals: [],
      stats: EMPTY_STATS,
      todayPriorities: [],
      upcomingMilestones: [],
    };
  }
}
