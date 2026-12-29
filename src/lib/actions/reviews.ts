"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getTodayInTimezone } from "@/lib/domain/dates";
import { syncGoalProgressInDb } from "@/lib/domain/recalculate-goal";
import type { GoalStatus, MilestoneStatus, PriorityLevel } from "@/types/database";

const saveWeeklyReviewSchema = z.object({
  weekStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  summary: z.record(z.string(), z.unknown()),
  achievements: z.string().trim().max(4000).optional(),
  challenges: z.string().trim().max(4000).optional(),
  lessons: z.string().trim().max(4000).optional(),
  nextWeekPriorities: z.string().trim().max(4000).optional(),
});

const saveMonthlyReviewSchema = z.object({
  year: z.number().int().min(2025).max(2035),
  month: z.number().int().min(1).max(12),
  summary: z.record(z.string(), z.unknown()),
  achievements: z.string().trim().max(4000).optional(),
  improvements: z.string().trim().max(4000).optional(),
  goalsToReconsider: z.string().trim().max(4000).optional(),
  nextMonthPriorities: z.string().trim().max(4000).optional(),
});

async function requireReviewAuth() {
  if (!getSupabaseConfig().isConfigured) {
    return { error: "Supabase is not configured. Add keys to .env.local." as const };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Please sign in to save reviews." as const };
  }
  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();

  const todayIso = getTodayInTimezone(profile?.timezone ?? "Africa/Lagos");
  return { supabase, user, todayIso };
}

export async function saveWeeklyReviewAction(
  rawInput: z.infer<typeof saveWeeklyReviewSchema>
): Promise<{ ok: boolean; error?: string }> {
  const parsed = saveWeeklyReviewSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: "Invalid weekly review input." };
  }

  const ctx = await requireReviewAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const input = parsed.data;
  const { error } = await ctx.supabase.from("weekly_reviews").upsert(
    {
      user_id: ctx.user.id,
      week_start_date: input.weekStartDate,
      summary: input.summary,
      achievements: input.achievements || null,
      challenges: input.challenges || null,
      lessons: input.lessons || null,
      next_week_priorities: input.nextWeekPriorities || null,
    },
    { onConflict: "user_id,week_start_date" }
  );

  if (error) return { ok: false, error: "Unable to save weekly review." };

  revalidatePath("/reviews");
  revalidatePath("/");
  return { ok: true };
}

export async function saveMonthlyReviewAction(
  rawInput: z.infer<typeof saveMonthlyReviewSchema>
): Promise<{ ok: boolean; error?: string }> {
  const parsed = saveMonthlyReviewSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: "Invalid monthly review input." };
  }

  const ctx = await requireReviewAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const input = parsed.data;
  const { error } = await ctx.supabase.from("monthly_reviews").upsert(
    {
      user_id: ctx.user.id,
      year: input.year,
      month: input.month,
      summary: input.summary,
      achievements: input.achievements || null,
      improvements: input.improvements || null,
      goals_to_reconsider: input.goalsToReconsider || null,
      next_month_priorities: input.nextMonthPriorities || null,
    },
    { onConflict: "user_id,year,month" }
  );

  if (error) return { ok: false, error: "Unable to save monthly review." };

  revalidatePath("/reviews");
  revalidatePath("/");
  return { ok: true };
}

export async function quickAdjustGoalFromReviewAction(params: {
  goalId: string;
  priority?: PriorityLevel;
  targetDate?: string | null;
  status?: GoalStatus;
  isArchived?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireReviewAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const updates: Record<string, unknown> = {};
  if (params.priority !== undefined) updates.priority = params.priority;
  if (params.targetDate !== undefined) updates.target_date = params.targetDate;
  if (params.status !== undefined) updates.status = params.status;
  if (params.isArchived !== undefined) updates.is_archived = params.isArchived;

  const { error } = await ctx.supabase
    .from("goals")
    .update(updates)
    .eq("id", params.goalId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to adjust goal." };

  await syncGoalProgressInDb(
    ctx.supabase,
    ctx.user.id,
    params.goalId,
    ctx.todayIso
  );

  revalidatePath("/reviews");
  revalidatePath("/goals");
  revalidatePath("/");
  return { ok: true };
}

export async function quickAdjustMilestoneFromReviewAction(params: {
  milestoneId: string;
  status?: MilestoneStatus;
  targetDate?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireReviewAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { data: ms } = await ctx.supabase
    .from("milestones")
    .select("id, goal_id")
    .eq("id", params.milestoneId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!ms) return { ok: false, error: "Milestone not found." };

  const updates: Record<string, unknown> = {};
  if (params.status !== undefined) {
    updates.status = params.status;
    updates.completed_at =
      params.status === "completed" ? new Date().toISOString() : null;
  }
  if (params.targetDate !== undefined) updates.target_date = params.targetDate;

  const { error } = await ctx.supabase
    .from("milestones")
    .update(updates)
    .eq("id", ms.id)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to adjust milestone." };

  await syncGoalProgressInDb(
    ctx.supabase,
    ctx.user.id,
    ms.goal_id,
    ctx.todayIso
  );

  revalidatePath("/reviews");
  revalidatePath("/goals");
  return { ok: true };
}
