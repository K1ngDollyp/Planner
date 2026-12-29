"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getTodayInTimezone } from "@/lib/domain/dates";
import { calculateGoalProgress } from "@/lib/domain/progress";
import { syncGoalProgressInDb } from "@/lib/domain/recalculate-goal";
import {
  createCategorySchema,
  recordGoalMetricSchema,
  upsertGoalSchema,
  upsertMilestoneSchema,
  type CreateCategoryInput,
  type RecordGoalMetricInput,
  type UpsertGoalInput,
  type UpsertMilestoneInput,
} from "@/lib/validation/goals";
import type { MilestoneStatus } from "@/types/database";

async function requireAuthenticatedClient() {
  if (!getSupabaseConfig().isConfigured) {
    return { error: "Supabase is not configured. Add your keys in .env.local." as const };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Please sign in to modify workspace records." as const };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();

  const todayIso = getTodayInTimezone(profile?.timezone ?? "Africa/Lagos");
  return { supabase, user, todayIso };
}

export async function createCategoryAction(
  rawInput: CreateCategoryInput
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const parsed = createCategorySchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid category" };
  }

  const ctx = await requireAuthenticatedClient();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { data, error } = await ctx.supabase
    .from("life_categories")
    .insert({
      user_id: ctx.user.id,
      name: parsed.data.name,
      description: parsed.data.description || null,
      color: parsed.data.color,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: "Unable to create life category." };
  }

  revalidatePath("/goals");
  revalidatePath("/habits");
  revalidatePath("/");
  return { ok: true, id: data.id };
}

export async function upsertGoalAction(
  rawInput: UpsertGoalInput
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const parsed = upsertGoalSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid goal data" };
  }

  const ctx = await requireAuthenticatedClient();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const input = parsed.data;
  const initialProgress = calculateGoalProgress({
    goalType: input.goalType,
    status: input.status,
    currentValue: input.currentValue ?? 0,
    targetValue: input.targetValue ?? null,
  });

  const payload = {
    user_id: ctx.user.id,
    category_id: input.categoryId || null,
    title: input.title,
    description: input.description || null,
    motivation: input.motivation || null,
    desired_outcome: input.desiredOutcome || null,
    success_criteria: input.successCriteria || null,
    goal_type: input.goalType,
    priority: input.priority,
    status: input.status,
    start_date: input.startDate || null,
    target_date: input.targetDate || null,
    target_value: input.goalType === "numeric" ? input.targetValue ?? null : null,
    current_value:
      input.goalType === "numeric" || input.goalType === "percentage"
        ? input.currentValue ?? 0
        : 0,
    unit: input.goalType === "numeric" ? input.unit || null : null,
    notes: input.notes || null,
  };

  if (input.id) {
    const { error } = await ctx.supabase
      .from("goals")
      .update(payload)
      .eq("id", input.id)
      .eq("user_id", ctx.user.id);

    if (error) {
      return { ok: false, error: "Unable to update goal." };
    }

    await syncGoalProgressInDb(ctx.supabase, ctx.user.id, input.id, ctx.todayIso);

    await ctx.supabase.from("activity_logs").insert({
      user_id: ctx.user.id,
      action: "updated_goal",
      entity_type: "goal",
      entity_id: input.id,
      metadata: { title: input.title },
    });

    revalidatePath("/goals");
    revalidatePath("/");
    return { ok: true, id: input.id };
  }

  const { data, error } = await ctx.supabase
    .from("goals")
    .insert({ ...payload, progress: initialProgress })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: "Unable to create goal." };
  }

  await ctx.supabase.from("activity_logs").insert({
    user_id: ctx.user.id,
    action: "created_goal",
    entity_type: "goal",
    entity_id: data.id,
    metadata: { title: input.title, goal_type: input.goalType },
  });

  revalidatePath("/goals");
  revalidatePath("/");
  return { ok: true, id: data.id };
}

export async function toggleGoalArchiveAction(
  goalId: string,
  archive: boolean
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase
    .from("goals")
    .update({ is_archived: archive })
    .eq("id", goalId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to update archive state." };

  revalidatePath("/goals");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteGoalAction(
  goalId: string
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase
    .from("goals")
    .delete()
    .eq("id", goalId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to delete goal." };

  revalidatePath("/goals");
  revalidatePath("/planner");
  revalidatePath("/");
  return { ok: true };
}

export async function recordGoalMetricAction(
  rawInput: RecordGoalMetricInput
): Promise<{ ok: boolean; error?: string }> {
  const parsed = recordGoalMetricSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid metric" };
  }

  const ctx = await requireAuthenticatedClient();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { goalId, recordedValue, note } = parsed.data;

  // Verify ownership of parent goal
  const { data: goal } = await ctx.supabase
    .from("goals")
    .select("id")
    .eq("id", goalId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!goal) {
    return { ok: false, error: "Goal not found." };
  }

  const { error: metricErr } = await ctx.supabase.from("goal_metrics").insert({
    user_id: ctx.user.id,
    goal_id: goalId,
    recorded_value: recordedValue,
    note: note || null,
  });

  if (metricErr) {
    return { ok: false, error: "Unable to record goal progress metric." };
  }

  const { error: goalErr } = await ctx.supabase
    .from("goals")
    .update({ current_value: recordedValue })
    .eq("id", goalId)
    .eq("user_id", ctx.user.id);

  if (goalErr) {
    return { ok: false, error: "Unable to update goal value." };
  }

  await syncGoalProgressInDb(ctx.supabase, ctx.user.id, goalId, ctx.todayIso);

  revalidatePath("/goals");
  revalidatePath("/");
  return { ok: true };
}

export async function upsertMilestoneAction(
  rawInput: UpsertMilestoneInput
): Promise<{ ok: boolean; error?: string }> {
  const parsed = upsertMilestoneSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid milestone" };
  }

  const ctx = await requireAuthenticatedClient();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const input = parsed.data;

  const { data: goal } = await ctx.supabase
    .from("goals")
    .select("id")
    .eq("id", input.goalId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!goal) {
    return { ok: false, error: "Parent goal not found." };
  }

  const payload = {
    user_id: ctx.user.id,
    goal_id: input.goalId,
    title: input.title,
    description: input.description || null,
    period_type: input.periodType,
    quarter: input.periodType === "quarter" ? input.quarter ?? 1 : null,
    month: input.periodType === "month" ? input.month ?? 1 : null,
    start_date: input.startDate || null,
    target_date: input.targetDate || null,
    status: input.status,
    completion_criteria: input.completionCriteria || null,
    notes: input.notes || null,
    completed_at:
      input.status === "completed" ? new Date().toISOString() : null,
  };

  if (input.id) {
    const { error } = await ctx.supabase
      .from("milestones")
      .update(payload)
      .eq("id", input.id)
      .eq("user_id", ctx.user.id);

    if (error) return { ok: false, error: "Unable to update milestone." };
  } else {
    const { count } = await ctx.supabase
      .from("milestones")
      .select("id", { count: "exact", head: true })
      .eq("goal_id", input.goalId)
      .eq("user_id", ctx.user.id);

    const { error } = await ctx.supabase
      .from("milestones")
      .insert({ ...payload, sort_order: count ?? 0 });

    if (error) return { ok: false, error: "Unable to create milestone." };
  }

  await syncGoalProgressInDb(ctx.supabase, ctx.user.id, input.goalId, ctx.todayIso);

  revalidatePath("/goals");
  revalidatePath("/planner");
  revalidatePath("/");
  return { ok: true };
}

export async function toggleMilestoneStatusAction(
  milestoneId: string,
  nextStatus: MilestoneStatus
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { data: ms } = await ctx.supabase
    .from("milestones")
    .select("id, goal_id, title")
    .eq("id", milestoneId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!ms) return { ok: false, error: "Milestone not found." };

  const { error } = await ctx.supabase
    .from("milestones")
    .update({
      status: nextStatus,
      completed_at: nextStatus === "completed" ? new Date().toISOString() : null,
    })
    .eq("id", milestoneId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to update milestone status." };

  await syncGoalProgressInDb(ctx.supabase, ctx.user.id, ms.goal_id, ctx.todayIso);

  if (nextStatus === "completed") {
    await ctx.supabase.from("activity_logs").insert({
      user_id: ctx.user.id,
      action: "completed_milestone",
      entity_type: "milestone",
      entity_id: ms.id,
      metadata: { title: ms.title },
    });
  }

  revalidatePath("/goals");
  revalidatePath("/");
  return { ok: true };
}

export async function reorderMilestoneAction(
  milestoneId: string,
  direction: "up" | "down"
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { data: current } = await ctx.supabase
    .from("milestones")
    .select("id, goal_id, sort_order")
    .eq("id", milestoneId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!current) return { ok: false, error: "Milestone not found." };

  const { data: siblings } = await ctx.supabase
    .from("milestones")
    .select("id, sort_order")
    .eq("goal_id", current.goal_id)
    .eq("user_id", ctx.user.id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (!siblings || siblings.length < 2) return { ok: true };

  const idx = siblings.findIndex((s) => s.id === milestoneId);
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (idx < 0 || swapIdx < 0 || swapIdx >= siblings.length) return { ok: true };

  const reordered = [...siblings];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(swapIdx, 0, moved!);

  await Promise.all(
    reordered.map((item, orderIndex) =>
      ctx.supabase
        .from("milestones")
        .update({ sort_order: orderIndex })
        .eq("id", item.id)
        .eq("user_id", ctx.user.id)
    )
  );

  revalidatePath("/goals");
  return { ok: true };
}

export async function deleteMilestoneAction(
  milestoneId: string
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthenticatedClient();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { data: ms } = await ctx.supabase
    .from("milestones")
    .select("id, goal_id")
    .eq("id", milestoneId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!ms) return { ok: false, error: "Milestone not found." };

  const { error } = await ctx.supabase
    .from("milestones")
    .delete()
    .eq("id", milestoneId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to delete milestone." };

  await syncGoalProgressInDb(ctx.supabase, ctx.user.id, ms.goal_id, ctx.todayIso);

  revalidatePath("/goals");
  revalidatePath("/planner");
  revalidatePath("/");
  return { ok: true };
}
