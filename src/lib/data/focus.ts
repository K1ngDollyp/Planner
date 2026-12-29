import "server-only";
import { connection } from "next/server";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getTodayInTimezone } from "@/lib/domain/dates";
import type { FocusSession, Profile } from "@/types/database";

export interface FocusWorkspaceData {
  isSupabaseConfigured: boolean;
  isAuthenticated: boolean;
  userEmail: string | null;
  profile: Profile | null;
  todayIso: string;
  sessions: FocusSession[];
  goals: Array<{ id: string; title: string }>;
  projects: Array<{ id: string; goal_id: string | null; name: string }>;
  tasks: Array<{
    id: string;
    goal_id: string | null;
    project_id: string | null;
    title: string;
  }>;
}

export async function getFocusWorkspaceData(): Promise<FocusWorkspaceData> {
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
      sessions: [],
      goals: [],
      projects: [],
      tasks: [],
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
        sessions: [],
        goals: [],
        projects: [],
        tasks: [],
      };
    }

    const { data: profileRow } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    const profile = (profileRow as Profile | null) ?? null;
    const todayIso = getTodayInTimezone(profile?.timezone ?? "Africa/Lagos");

    const [sessionsRes, goalsRes, projectsRes, tasksRes] = await Promise.all([
      supabase
        .from("focus_sessions")
        .select("*")
        .eq("user_id", user.id)
        .order("started_at", { ascending: false })
        .limit(200),
      supabase
        .from("goals")
        .select("id, title")
        .eq("user_id", user.id)
        .eq("is_archived", false)
        .order("title", { ascending: true }),
      supabase
        .from("projects")
        .select("id, goal_id, name")
        .eq("user_id", user.id)
        .neq("status", "archived")
        .order("name", { ascending: true }),
      supabase
        .from("tasks")
        .select("id, goal_id, project_id, title")
        .eq("user_id", user.id)
        .in("status", ["todo", "in_progress"])
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    return {
      isSupabaseConfigured: true,
      isAuthenticated: true,
      userEmail: user.email ?? null,
      profile,
      todayIso,
      sessions: (sessionsRes.data as FocusSession[]) ?? [],
      goals: goalsRes.data ?? [],
      projects: projectsRes.data ?? [],
      tasks: tasksRes.data ?? [],
    };
  } catch {
    return {
      isSupabaseConfigured: isConfigured,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      todayIso: fallbackToday,
      sessions: [],
      goals: [],
      projects: [],
      tasks: [],
    };
  }
}
