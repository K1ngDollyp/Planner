"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  toggleHabitLogSchema,
  upsertHabitSchema,
  type ToggleHabitLogInput,
  type UpsertHabitInput,
} from "@/lib/validation/habits";

async function requireHabitAuth() {
  if (!getSupabaseConfig().isConfigured) {
    return { error: "Supabase is not configured. Add keys to .env.local." as const };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Please sign in to manage habits." as const };
  }
  return { supabase, user };
}

export async function upsertHabitAction(
  rawInput: UpsertHabitInput
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const parsed = upsertHabitSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid habit" };
  }

  const ctx = await requireHabitAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const input = parsed.data;
  const payload = {
    user_id: ctx.user.id,
    category_id: input.categoryId || null,
    goal_id: input.goalId || null,
    name: input.name,
    description: input.description || null,
    frequency_type: input.frequencyType,
    target_frequency: input.targetFrequency,
    days_of_week: input.daysOfWeek,
    start_date: input.startDate,
    reminder_time: input.reminderTime || null,
  };

  if (input.id) {
    const { error } = await ctx.supabase
      .from("habits")
      .update(payload)
      .eq("id", input.id)
      .eq("user_id", ctx.user.id);

    if (error) return { ok: false, error: "Unable to update habit." };
    revalidatePath("/habits");
    revalidatePath("/planner");
    revalidatePath("/");
    return { ok: true, id: input.id };
  }

  const { data, error } = await ctx.supabase
    .from("habits")
    .insert(payload)
    .select("id")
    .single();

  if (error || !data) return { ok: false, error: "Unable to create habit." };

  revalidatePath("/habits");
  revalidatePath("/planner");
  revalidatePath("/");
  return { ok: true, id: data.id };
}

export async function toggleHabitLogAction(
  rawInput: ToggleHabitLogInput
): Promise<{ ok: boolean; error?: string }> {
  const parsed = toggleHabitLogSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: "Invalid habit log input." };
  }

  const ctx = await requireHabitAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { habitId, logDate, completed, note } = parsed.data;

  // Verify habit ownership
  const { data: habit } = await ctx.supabase
    .from("habits")
    .select("id")
    .eq("id", habitId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!habit) return { ok: false, error: "Habit not found." };

  if (completed) {
    const { error } = await ctx.supabase.from("habit_logs").upsert(
      {
        user_id: ctx.user.id,
        habit_id: habitId,
        log_date: logDate,
        completed: true,
        note: note || null,
      },
      { onConflict: "habit_id,log_date" }
    );
    if (error) return { ok: false, error: "Unable to log habit completion." };
  } else {
    const { error } = await ctx.supabase
      .from("habit_logs")
      .delete()
      .eq("habit_id", habitId)
      .eq("log_date", logDate)
      .eq("user_id", ctx.user.id);
    if (error) return { ok: false, error: "Unable to update habit log." };
  }

  revalidatePath("/habits");
  revalidatePath("/planner");
  revalidatePath("/");
  return { ok: true };
}

export async function setHabitStateAction(params: {
  habitId: string;
  isPaused?: boolean;
  isArchived?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireHabitAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const updates: Record<string, boolean> = {};
  if (params.isPaused !== undefined) updates.is_paused = params.isPaused;
  if (params.isArchived !== undefined) updates.is_archived = params.isArchived;

  const { error } = await ctx.supabase
    .from("habits")
    .update(updates)
    .eq("id", params.habitId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to update habit status." };

  revalidatePath("/habits");
  revalidatePath("/planner");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteHabitAction(
  habitId: string
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireHabitAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase
    .from("habits")
    .delete()
    .eq("id", habitId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to delete habit." };

  revalidatePath("/habits");
  revalidatePath("/planner");
  revalidatePath("/");
  return { ok: true };
}
