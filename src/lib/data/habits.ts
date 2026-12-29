import "server-only";
import { connection } from "next/server";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { addDaysIso, getTodayInTimezone } from "@/lib/domain/dates";
import type {
  Habit,
  HabitLog,
  LifeCategory,
  Profile,
  UserPreferences,
} from "@/types/database";

export interface HabitsWorkspaceData {
  isSupabaseConfigured: boolean;
  isAuthenticated: boolean;
  userEmail: string | null;
  profile: Profile | null;
  preferences: UserPreferences | null;
  todayIso: string;
  habits: Habit[];
  logs: HabitLog[];
  categories: LifeCategory[];
  goals: Array<{ id: string; title: string }>;
}

export async function getHabitsWorkspaceData(): Promise<HabitsWorkspaceData> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  const fallbackToday = getTodayInTimezone("Africa/Lagos");

  if (!isConfigured) {
    return {
      isSupabaseConfigured: false,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      preferences: null,
      todayIso: fallbackToday,
      habits: [],
      logs: [],
      categories: [],
      goals: [],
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
        todayIso: fallbackToday,
        habits: [],
        logs: [],
        categories: [],
        goals: [],
      };
    }

    const { data: profileRow } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    const profile = (profileRow as Profile | null) ?? null;
    const todayIso = getTodayInTimezone(profile?.timezone ?? "Africa/Lagos");
    const windowStartIso = addDaysIso(todayIso, -90);

    const [prefsRes, habitsRes, logsRes, categoriesRes, goalsRes] =
      await Promise.all([
        supabase
          .from("user_preferences")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("habits")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: true }),
        supabase
          .from("habit_logs")
          .select("*")
          .eq("user_id", user.id)
          .gte("log_date", windowStartIso)
          .order("log_date", { ascending: false }),
        supabase
          .from("life_categories")
          .select("*")
          .eq("user_id", user.id)
          .eq("is_archived", false)
          .order("sort_order", { ascending: true }),
        supabase
          .from("goals")
          .select("id, title")
          .eq("user_id", user.id)
          .eq("is_archived", false)
          .order("title", { ascending: true }),
      ]);

    return {
      isSupabaseConfigured: true,
      isAuthenticated: true,
      userEmail: user.email ?? null,
      profile,
      preferences: (prefsRes.data as UserPreferences | null) ?? null,
      todayIso,
      habits: ((habitsRes.data as Habit[]) ?? []).map((h) => ({
        ...h,
        days_of_week: Array.isArray(h.days_of_week) ? h.days_of_week : [],
      })),
      logs: (logsRes.data as HabitLog[]) ?? [],
      categories: (categoriesRes.data as LifeCategory[]) ?? [],
      goals: goalsRes.data ?? [],
    };
  } catch {
    return {
      isSupabaseConfigured: isConfigured,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      preferences: null,
      todayIso: fallbackToday,
      habits: [],
      logs: [],
      categories: [],
      goals: [],
    };
  }
}
