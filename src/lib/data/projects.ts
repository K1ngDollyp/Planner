import "server-only";
import { connection } from "next/server";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type {
  Milestone,
  Profile,
  Project,
  ResourceItem,
  Task,
} from "@/types/database";

export interface ProjectsWorkspaceData {
  isSupabaseConfigured: boolean;
  isAuthenticated: boolean;
  userEmail: string | null;
  profile: Profile | null;
  projects: Project[];
  goals: Array<{ id: string; title: string }>;
  milestones: Milestone[];
  tasks: Array<
    Pick<
      Task,
      "id" | "project_id" | "goal_id" | "title" | "status" | "priority" | "due_date"
    >
  >;
  resources: ResourceItem[];
}

export async function getProjectsWorkspaceData(): Promise<ProjectsWorkspaceData> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return {
      isSupabaseConfigured: false,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      projects: [],
      goals: [],
      milestones: [],
      tasks: [],
      resources: [],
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
        projects: [],
        goals: [],
        milestones: [],
        tasks: [],
        resources: [],
      };
    }

    const [
      profileRes,
      projectsRes,
      goalsRes,
      milestonesRes,
      tasksRes,
      resourcesRes,
    ] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase
        .from("projects")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("goals")
        .select("id, title")
        .eq("user_id", user.id)
        .eq("is_archived", false)
        .order("title", { ascending: true }),
      supabase
        .from("milestones")
        .select("*")
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("tasks")
        .select("id, project_id, goal_id, title, status, priority, due_date")
        .eq("user_id", user.id)
        .not("project_id", "is", null),
      supabase
        .from("resources")
        .select("*")
        .eq("user_id", user.id)
        .not("project_id", "is", null)
        .order("created_at", { ascending: false }),
    ]);

    return {
      isSupabaseConfigured: true,
      isAuthenticated: true,
      userEmail: user.email ?? null,
      profile: (profileRes.data as Profile | null) ?? null,
      projects: (projectsRes.data as Project[]) ?? [],
      goals: goalsRes.data ?? [],
      milestones: (milestonesRes.data as Milestone[]) ?? [],
      tasks: (tasksRes.data as ProjectsWorkspaceData["tasks"]) ?? [],
      resources: (resourcesRes.data as ResourceItem[]) ?? [],
    };
  } catch {
    return {
      isSupabaseConfigured: isConfigured,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      projects: [],
      goals: [],
      milestones: [],
      tasks: [],
      resources: [],
    };
  }
}
