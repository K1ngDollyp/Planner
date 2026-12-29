"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  getTodayInTimezone,
  getWeekStartIso,
  parseIsoDate,
} from "@/lib/domain/dates";
import { buildDueReminders } from "@/lib/domain/notifications";
import type {
  AppNotification,
  Habit,
  Milestone,
  Task,
  UserPreferences,
} from "@/types/database";

export async function syncAndListNotificationsAction(): Promise<{
  ok: boolean;
  notifications: AppNotification[];
  unreadCount: number;
}> {
  if (!getSupabaseConfig().isConfigured) {
    return { ok: true, notifications: [], unreadCount: 0 };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { ok: true, notifications: [], unreadCount: 0 };
    }

    const [
      profileRes,
      prefsRes,
      existingNotifsRes,
      tasksRes,
      milestonesRes,
      habitsRes,
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("timezone, week_start")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("user_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(40),
      supabase
        .from("tasks")
        .select("id, title, status, due_date")
        .eq("user_id", user.id)
        .not("status", "in", '("completed","cancelled")'),
      supabase
        .from("milestones")
        .select("id, title, status, target_date")
        .eq("user_id", user.id)
        .not("status", "in", '("completed","paused")'),
      supabase
        .from("habits")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_archived", false)
        .eq("is_paused", false),
    ]);

    const todayIso = getTodayInTimezone(
      profileRes.data?.timezone ?? "Africa/Lagos"
    );
    const weekStartIso = getWeekStartIso(
      todayIso,
      profileRes.data?.week_start ?? 1
    );
    const dt = parseIsoDate(todayIso);

    const [habitLogsTodayRes, weeklyRevRes, monthlyRevRes] = await Promise.all([
      supabase
        .from("habit_logs")
        .select("habit_id")
        .eq("user_id", user.id)
        .eq("log_date", todayIso)
        .eq("completed", true),
      supabase
        .from("weekly_reviews")
        .select("id")
        .eq("user_id", user.id)
        .eq("week_start_date", weekStartIso)
        .maybeSingle(),
      supabase
        .from("monthly_reviews")
        .select("id")
        .eq("user_id", user.id)
        .eq("year", dt.getUTCFullYear())
        .eq("month", dt.getUTCMonth() + 1)
        .maybeSingle(),
    ]);

    const existingList = (existingNotifsRes.data as AppNotification[]) ?? [];
    // Track dedupe keys embedded in notification_type|date|entity
    const existingKeys = new Set<string>();
    for (const n of existingList) {
      const createdDate = n.created_at.slice(0, 10);
      if (n.notification_type === "overdue_tasks") {
        existingKeys.add(`overdue_tasks:${createdDate}`);
      } else if (n.notification_type === "upcoming_deadline" && n.entity_id) {
        existingKeys.add(`upcoming_deadline:${n.entity_id}:${createdDate}`);
      } else if (n.notification_type === "milestone_deadline" && n.entity_id) {
        existingKeys.add(`milestone_deadline:${n.entity_id}:${createdDate}`);
      } else if (n.notification_type === "habit_schedule") {
        existingKeys.add(`habit_schedule:${createdDate}`);
      } else if (n.notification_type === "weekly_review") {
        existingKeys.add(`weekly_review:${weekStartIso}`);
      } else if (n.notification_type === "monthly_review") {
        const ym = `${dt.getUTCFullYear()}-${String(
          dt.getUTCMonth() + 1
        ).padStart(2, "0")}`;
        existingKeys.add(`monthly_review:${ym}`);
      }
    }

    const candidates = buildDueReminders({
      todayIso,
      weekStartIso,
      preferences: (prefsRes.data as UserPreferences | null) ?? null,
      tasks: (tasksRes.data as Task[]) ?? [],
      milestones: (milestonesRes.data as Milestone[]) ?? [],
      habits: ((habitsRes.data as Habit[]) ?? []).map((h) => ({
        ...h,
        days_of_week: Array.isArray(h.days_of_week) ? h.days_of_week : [],
      })),
      completedHabitIdsToday: new Set(
        (habitLogsTodayRes.data ?? []).map((l) => l.habit_id as string)
      ),
      hasWeeklyReviewForCurrentWeek: Boolean(weeklyRevRes.data),
      hasMonthlyReviewForCurrentMonth: Boolean(monthlyRevRes.data),
      existingDedupeKeys: existingKeys,
    });

    if (candidates.length > 0) {
      const { data: inserted } = await supabase
        .from("notifications")
        .insert(
          candidates.map((c) => ({
            user_id: user.id,
            title: c.title,
            message: c.message,
            notification_type: c.notificationType,
            entity_type: c.entityType,
            entity_id: c.entityId,
            is_read: false,
          }))
        )
        .select("*");

      const combined = [
        ...((inserted as AppNotification[]) ?? []),
        ...existingList,
      ].slice(0, 25);

      return {
        ok: true,
        notifications: combined,
        unreadCount: combined.filter((n) => !n.is_read).length,
      };
    }

    const sliced = existingList.slice(0, 25);
    return {
      ok: true,
      notifications: sliced,
      unreadCount: sliced.filter((n) => !n.is_read).length,
    };
  } catch {
    return { ok: false, notifications: [], unreadCount: 0 };
  }
}

export async function markNotificationReadAction(
  notificationId: string
): Promise<{ ok: boolean }> {
  if (!getSupabaseConfig().isConfigured) return { ok: true };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", notificationId)
    .eq("user_id", user.id);

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function markAllNotificationsReadAction(): Promise<{ ok: boolean }> {
  if (!getSupabaseConfig().isConfigured) return { ok: true };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", user.id)
    .eq("is_read", false);

  revalidatePath("/", "layout");
  return { ok: true };
}
