import "server-only";
import { connection } from "next/server";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getTodayInTimezone } from "@/lib/domain/dates";
import type {
  FocusSession,
  Goal,
  Habit,
  HabitLog,
  LifeCategory,
  Milestone,
  Profile,
  Project,
  Task,
} from "@/types/database";

export interface AnalyticsWorkspaceData {
  isSupabaseConfigured: boolean;
  isAuthenticated: boolean;
  userEmail: string | null;
  profile: Profile | null;
  todayIso: string;
  categories: LifeCategory[];
  goals: Goal[];
  milestones: Milestone[];
  projects: Project[];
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
  habits: Habit[];
  habitLogs: HabitLog[];
  focusSessions: FocusSession[];
}

export async function getAnalyticsWorkspaceData(): Promise<AnalyticsWorkspaceData> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  const fallbackToday = getTodayInTimezone("Africa/Lagos");

  if (!isConfigured) {
    return {
      isSupabaseConfigured: false,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      todayIso: fallbackToday,
      categories: [],
      goals: [],
      milestones: [],
      projects: [],
      tasks: [],
      habits: [],
      habitLogs: [],
      focusSessions: [],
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
        categories: [],
        goals: [],
        milestones: [],
        projects: [],
        tasks: [],
        habits: [],
        habitLogs: [],
        focusSessions: [],
      };
    }

    const { data: profileRow } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    const profile = (profileRow as Profile | null) ?? null;
    const todayIso = getTodayInTimezone(profile?.timezone ?? "Africa/Lagos");

    const [
      categoriesRes,
      goalsRes,
      milestonesRes,
      projectsRes,
      tasksRes,
      habitsRes,
      habitLogsRes,
      focusRes,
    ] = await Promise.all([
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
        .order("created_at", { ascending: false }),
      supabase.from("milestones").select("*").eq("user_id", user.id),
      supabase.from("projects").select("*").eq("user_id", user.id),
      supabase
        .from("tasks")
        .select(
          "id, project_id, priority, status, scheduled_date, completed_at, rescheduled_count"
        )
        .eq("user_id", user.id),
      supabase.from("habits").select("*").eq("user_id", user.id),
      supabase
        .from("habit_logs")
        .select("*")
        .eq("user_id", user.id)
        .limit(2500),
      supabase
        .from("focus_sessions")
        .select("*")
        .eq("user_id", user.id)
        .limit(1500),
    ]);

    return {
      isSupabaseConfigured: true,
      isAuthenticated: true,
      userEmail: user.email ?? null,
      profile,
      todayIso,
      categories: (categoriesRes.data as LifeCategory[]) ?? [],
      goals: (goalsRes.data as Goal[]) ?? [],
      milestones: (milestonesRes.data as Milestone[]) ?? [],
      projects: (projectsRes.data as Project[]) ?? [],
      tasks: (tasksRes.data as AnalyticsWorkspaceData["tasks"]) ?? [],
      habits: ((habitsRes.data as Habit[]) ?? []).map((h) => ({
        ...h,
        days_of_week: Array.isArray(h.days_of_week) ? h.days_of_week : [],
      })),
      habitLogs: (habitLogsRes.data as HabitLog[]) ?? [],
      focusSessions: (focusRes.data as FocusSession[]) ?? [],
    };
  } catch {
    return {
      isSupabaseConfigured: isConfigured,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      todayIso: fallbackToday,
      categories: [],
      goals: [],
      milestones: [],
      projects: [],
      tasks: [],
      habits: [],
      habitLogs: [],
      focusSessions: [],
    };
  }
}
