import "server-only";
import { connection } from "next/server";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getTodayInTimezone } from "@/lib/domain/dates";
import type {
  DailyJournalContent,
  Habit,
  HabitLog,
  Profile,
  Subtask,
  Task,
} from "@/types/database";

export interface PlannerWorkspaceData {
  isSupabaseConfigured: boolean;
  isAuthenticated: boolean;
  userEmail: string | null;
  profile: Profile | null;
  todayIso: string;
  tasks: Task[];
  goals: Array<{ id: string; title: string; priority: string }>;
  milestones: Array<{ id: string; goal_id: string; title: string }>;
  projects: Array<{ id: string; goal_id: string | null; name: string }>;
  habits: Habit[];
  habitLogs: HabitLog[];
  dailyNotesByDate: Record<string, DailyJournalContent>;
}

export async function getPlannerWorkspaceData(): Promise<PlannerWorkspaceData> {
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
      tasks: [],
      goals: [],
      milestones: [],
      projects: [],
      habits: [],
      habitLogs: [],
      dailyNotesByDate: {},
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
        tasks: [],
        goals: [],
        milestones: [],
        projects: [],
        habits: [],
        habitLogs: [],
        dailyNotesByDate: {},
      };
    }

    const { data: profileData } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    const profile = (profileData as Profile | null) ?? null;
    const todayIso = getTodayInTimezone(profile?.timezone ?? "Africa/Lagos");

    const [
      tasksRes,
      subtasksRes,
      goalsRes,
      milestonesRes,
      projectsRes,
      habitsRes,
      habitLogsRes,
      dailyJournalsRes,
    ] = await Promise.all([
      supabase
        .from("tasks")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("subtasks")
        .select("*")
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("goals")
        .select("id, title, priority")
        .eq("user_id", user.id)
        .eq("is_archived", false)
        .order("title", { ascending: true }),
      supabase
        .from("milestones")
        .select("id, goal_id, title")
        .eq("user_id", user.id)
        .neq("status", "completed")
        .order("sort_order", { ascending: true }),
      supabase
        .from("projects")
        .select("id, goal_id, name")
        .eq("user_id", user.id)
        .neq("status", "archived")
        .order("name", { ascending: true }),
      supabase
        .from("habits")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_archived", false)
        .eq("is_paused", false)
        .order("created_at", { ascending: true }),
      supabase
        .from("habit_logs")
        .select("*")
        .eq("user_id", user.id)
        .order("log_date", { ascending: false })
        .limit(400),
      supabase
        .from("journal_entries")
        .select("entry_date, content")
        .eq("user_id", user.id)
        .eq("entry_type", "daily")
        .order("entry_date", { ascending: false })
        .limit(60),
    ]);

    const subtasksByTask = new Map<string, Subtask[]>();
    for (const st of (subtasksRes.data as Subtask[]) ?? []) {
      const list = subtasksByTask.get(st.task_id) ?? [];
      list.push(st);
      subtasksByTask.set(st.task_id, list);
    }

    const tasks = ((tasksRes.data as Task[]) ?? []).map((t) => ({
      ...t,
      tags: Array.isArray(t.tags) ? t.tags : [],
      rescheduled_count: Number(t.rescheduled_count ?? 0),
      subtasks: subtasksByTask.get(t.id) ?? [],
    }));

    const dailyNotesByDate: Record<string, DailyJournalContent> = {};
    for (const entry of dailyJournalsRes.data ?? []) {
      if (entry.entry_date && typeof entry.content === "object" && entry.content) {
        dailyNotesByDate[entry.entry_date] = entry.content as DailyJournalContent;
      }
    }

    return {
      isSupabaseConfigured: true,
      isAuthenticated: true,
      userEmail: user.email ?? null,
      profile,
      todayIso,
      tasks,
      goals: goalsRes.data ?? [],
      milestones: milestonesRes.data ?? [],
      projects: projectsRes.data ?? [],
      habits: (habitsRes.data as Habit[]) ?? [],
      habitLogs: (habitLogsRes.data as HabitLog[]) ?? [],
      dailyNotesByDate,
    };
  } catch {
    return {
      isSupabaseConfigured: isConfigured,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      todayIso: fallbackToday,
      tasks: [],
      goals: [],
      milestones: [],
      projects: [],
      habits: [],
      habitLogs: [],
      dailyNotesByDate: {},
    };
  }
}
