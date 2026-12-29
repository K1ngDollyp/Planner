import "server-only";
import { connection } from "next/server";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type {
  Goal,
  GoalMetric,
  LifeCategory,
  Milestone,
  Profile,
} from "@/types/database";

export interface GoalsWorkspaceData {
  isSupabaseConfigured: boolean;
  isAuthenticated: boolean;
  userEmail: string | null;
  profile: Profile | null;
  categories: LifeCategory[];
  goals: Goal[];
  milestones: Milestone[];
  metrics: GoalMetric[];
  tasksSummary: Array<{
    id: string;
    goal_id: string | null;
    milestone_id: string | null;
    title: string;
    status: string;
  }>;
  projectsSummary: Array<{
    id: string;
    goal_id: string | null;
    name: string;
    status: string;
  }>;
}

export async function getGoalsWorkspaceData(): Promise<GoalsWorkspaceData> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return {
      isSupabaseConfigured: false,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      categories: [],
      goals: [],
      milestones: [],
      metrics: [],
      tasksSummary: [],
      projectsSummary: [],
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
        categories: [],
        goals: [],
        milestones: [],
        metrics: [],
        tasksSummary: [],
        projectsSummary: [],
      };
    }

    const [
      profileRes,
      categoriesRes,
      goalsRes,
      milestonesRes,
      metricsRes,
      tasksRes,
      projectsRes,
    ] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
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
      supabase
        .from("milestones")
        .select("*")
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("goal_metrics")
        .select("*")
        .eq("user_id", user.id)
        .order("recorded_at", { ascending: false })
        .limit(100),
      supabase
        .from("tasks")
        .select("id, goal_id, milestone_id, title, status")
        .eq("user_id", user.id)
        .not("goal_id", "is", null),
      supabase
        .from("projects")
        .select("id, goal_id, name, status")
        .eq("user_id", user.id)
        .not("goal_id", "is", null),
    ]);

    return {
      isSupabaseConfigured: true,
      isAuthenticated: true,
      userEmail: user.email ?? null,
      profile: (profileRes.data as Profile | null) ?? null,
      categories: (categoriesRes.data as LifeCategory[]) ?? [],
      goals: (goalsRes.data as Goal[]) ?? [],
      milestones: (milestonesRes.data as Milestone[]) ?? [],
      metrics: (metricsRes.data as GoalMetric[]) ?? [],
      tasksSummary: tasksRes.data ?? [],
      projectsSummary: projectsRes.data ?? [],
    };
  } catch {
    return {
      isSupabaseConfigured: isConfigured,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      categories: [],
      goals: [],
      milestones: [],
      metrics: [],
      tasksSummary: [],
      projectsSummary: [],
    };
  }
}
