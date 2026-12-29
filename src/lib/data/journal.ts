import "server-only";
import { connection } from "next/server";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getTodayInTimezone } from "@/lib/domain/dates";
import type { JournalEntry, Profile } from "@/types/database";

export interface JournalWorkspaceData {
  isSupabaseConfigured: boolean;
  isAuthenticated: boolean;
  userEmail: string | null;
  profile: Profile | null;
  todayIso: string;
  entries: JournalEntry[];
  goals: Array<{ id: string; title: string }>;
}

export async function getJournalWorkspaceData(): Promise<JournalWorkspaceData> {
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
      entries: [],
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
        todayIso: fallbackToday,
        entries: [],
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

    const [entriesRes, goalsRes] = await Promise.all([
      supabase
        .from("journal_entries")
        .select("*")
        .eq("user_id", user.id)
        .order("entry_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("goals")
        .select("id, title")
        .eq("user_id", user.id)
        .eq("is_archived", false)
        .order("title", { ascending: true }),
    ]);

    const entries = ((entriesRes.data as JournalEntry[]) ?? []).map((e) => ({
      ...e,
      content:
        typeof e.content === "object" && e.content !== null
          ? (e.content as Record<string, string>)
          : {},
      tags: Array.isArray(e.tags) ? e.tags : [],
      related_goal_ids: Array.isArray(e.related_goal_ids)
        ? e.related_goal_ids
        : [],
    }));

    return {
      isSupabaseConfigured: true,
      isAuthenticated: true,
      userEmail: user.email ?? null,
      profile,
      todayIso,
      entries,
      goals: goalsRes.data ?? [],
    };
  } catch {
    return {
      isSupabaseConfigured: isConfigured,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      todayIso: fallbackToday,
      entries: [],
      goals: [],
    };
  }
}
