import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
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

function verifyCronSecret(authHeader: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !authHeader) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authHeader);
  if (expected.length !== received.length) return false;
  return timingSafeEqual(expected, received);
}

/**
 * Scheduled execution endpoint for Vercel Cron (or external scheduler).
 * Requires CRON_SECRET and server-only SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY.
 */
export async function GET(request: Request) {
  if (!verifyCronSecret(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json(
      { error: "Server Supabase credentials not configured for cron." },
      { status: 503 }
    );
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: profiles, error: profilesErr } = await admin
    .from("profiles")
    .select("id, timezone, week_start")
    .limit(500);

  if (profilesErr || !profiles) {
    return NextResponse.json(
      { error: "Failed to query user profiles." },
      { status: 500 }
    );
  }

  let generatedCount = 0;

  for (const profile of profiles) {
    const todayIso = getTodayInTimezone(profile.timezone ?? "Africa/Lagos");
    const weekStartIso = getWeekStartIso(todayIso, profile.week_start ?? 1);
    const dt = parseIsoDate(todayIso);

    const [
      prefsRes,
      existingNotifsRes,
      tasksRes,
      milestonesRes,
      habitsRes,
      habitLogsRes,
      weeklyRes,
      monthlyRes,
    ] = await Promise.all([
      admin
        .from("user_preferences")
        .select("*")
        .eq("user_id", profile.id)
        .maybeSingle(),
      admin
        .from("notifications")
        .select("notification_type, entity_id, created_at")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(40),
      admin
        .from("tasks")
        .select("id, title, status, due_date")
        .eq("user_id", profile.id)
        .not("status", "in", '("completed","cancelled")'),
      admin
        .from("milestones")
        .select("id, title, status, target_date")
        .eq("user_id", profile.id)
        .not("status", "in", '("completed","paused")'),
      admin
        .from("habits")
        .select("*")
        .eq("user_id", profile.id)
        .eq("is_archived", false)
        .eq("is_paused", false),
      admin
        .from("habit_logs")
        .select("habit_id")
        .eq("user_id", profile.id)
        .eq("log_date", todayIso)
        .eq("completed", true),
      admin
        .from("weekly_reviews")
        .select("id")
        .eq("user_id", profile.id)
        .eq("week_start_date", weekStartIso)
        .maybeSingle(),
      admin
        .from("monthly_reviews")
        .select("id")
        .eq("user_id", profile.id)
        .eq("year", dt.getUTCFullYear())
        .eq("month", dt.getUTCMonth() + 1)
        .maybeSingle(),
    ]);

    const existingKeys = new Set<string>();
    for (const n of (existingNotifsRes.data as Array<
      Pick<AppNotification, "notification_type" | "entity_id" | "created_at">
    >) ?? []) {
      const d = n.created_at.slice(0, 10);
      if (n.notification_type === "overdue_tasks") {
        existingKeys.add(`overdue_tasks:${d}`);
      } else if (n.notification_type === "upcoming_deadline" && n.entity_id) {
        existingKeys.add(`upcoming_deadline:${n.entity_id}:${d}`);
      } else if (n.notification_type === "milestone_deadline" && n.entity_id) {
        existingKeys.add(`milestone_deadline:${n.entity_id}:${d}`);
      } else if (n.notification_type === "habit_schedule") {
        existingKeys.add(`habit_schedule:${d}`);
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
        (habitLogsRes.data ?? []).map((l) => l.habit_id as string)
      ),
      hasWeeklyReviewForCurrentWeek: Boolean(weeklyRes.data),
      hasMonthlyReviewForCurrentMonth: Boolean(monthlyRes.data),
      existingDedupeKeys: existingKeys,
    });

    if (candidates.length > 0) {
      await admin.from("notifications").insert(
        candidates.map((c) => ({
          user_id: profile.id,
          title: c.title,
          message: c.message,
          notification_type: c.notificationType,
          entity_type: c.entityType,
          entity_id: c.entityId,
          is_read: false,
        }))
      );
      generatedCount += candidates.length;
    }
  }

  return NextResponse.json({
    ok: true,
    evaluatedUsers: profiles.length,
    notificationsCreated: generatedCount,
  });
}
