"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/env";
import {
  completeOnboardingSchema,
  type CompleteOnboardingInput,
} from "@/lib/validation/onboarding";

export async function saveOnboardingAction(
  rawInput: CompleteOnboardingInput
): Promise<{ ok: boolean; error?: string }> {
  if (!getSupabaseConfig().isConfigured) {
    return {
      ok: false,
      error: "Supabase is not configured. Connect NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY first.",
    };
  }

  const parsed = completeOnboardingSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Please review your onboarding entries.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Please sign in to save your onboarding setup." };
  }

  const input = parsed.data;

  // 1. Upsert profile
  const { error: profileError } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      full_name: input.fullName ? input.fullName : undefined,
      timezone: input.timezone,
      currency: input.currency.toUpperCase(),
      secondary_currency: input.secondaryCurrency
        ? input.secondaryCurrency.toUpperCase()
        : null,
      week_start: input.weekStart,
      work_start_time: input.workStartTime,
      work_end_time: input.workEndTime,
      onboarding_completed: input.markCompleted,
      onboarding_step: input.currentStep,
    },
    { onConflict: "id" }
  );

  if (profileError) {
    return { ok: false, error: "Unable to save your profile preferences." };
  }

  // 2. Upsert user preferences
  const { error: prefsError } = await supabase.from("user_preferences").upsert(
    {
      user_id: user.id,
      notifications_enabled: input.notificationsEnabled,
      deadline_reminders: input.deadlineReminders,
      habit_reminders: input.habitReminders,
      review_reminders: input.reviewReminders,
    },
    { onConflict: "user_id" }
  );

  if (prefsError) {
    return { ok: false, error: "Unable to save your reminder settings." };
  }

  // 3. Upsert annual vision & top 3 priorities (only user-entered values)
  const cleanPriorities = input.topPriorities
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  if (input.visionStatement?.trim() || cleanPriorities.length > 0) {
    const { error: visionError } = await supabase.from("annual_visions").upsert(
      {
        user_id: user.id,
        year: 2027,
        vision_statement: input.visionStatement?.trim() || null,
        top_priorities: cleanPriorities,
      },
      { onConflict: "user_id,year" }
    );

    if (visionError) {
      return { ok: false, error: "Unable to save your 2027 vision." };
    }
  }

  // 4. Insert selected life categories (avoiding duplicates by name)
  const categoryIdByName = new Map<string, string>();
  const { data: existingCategories } = await supabase
    .from("life_categories")
    .select("id, name")
    .eq("user_id", user.id);

  for (const cat of existingCategories ?? []) {
    categoryIdByName.set(cat.name.toLowerCase(), cat.id);
  }

  const newCategoriesToInsert = input.categories.filter(
    (c) => !categoryIdByName.has(c.name.toLowerCase())
  );

  if (newCategoriesToInsert.length > 0) {
    const { data: insertedCategories, error: catError } = await supabase
      .from("life_categories")
      .insert(
        newCategoriesToInsert.map((c, idx) => ({
          user_id: user.id,
          name: c.name,
          description: c.description || null,
          color: c.color,
          sort_order: (existingCategories?.length ?? 0) + idx,
        }))
      )
      .select("id, name");

    if (catError) {
      return { ok: false, error: "Unable to save your selected life categories." };
    }

    for (const cat of insertedCategories ?? []) {
      categoryIdByName.set(cat.name.toLowerCase(), cat.id);
    }
  }

  // 5. Insert user-created goals (if any were entered during onboarding)
  const validGoals = input.goals.filter((g) => g.title.trim().length >= 2);
  if (validGoals.length > 0) {
    const { data: insertedGoals, error: goalsError } = await supabase
      .from("goals")
      .insert(
        validGoals.map((g) => ({
          user_id: user.id,
          category_id: g.categoryName
            ? categoryIdByName.get(g.categoryName.toLowerCase()) ?? null
            : null,
          title: g.title.trim(),
          motivation: g.motivation?.trim() || null,
          goal_type: g.goalType,
          priority: g.priority,
          status: "not_started",
          start_date: "2027-01-01",
          target_date: g.targetDate || "2027-12-31",
          target_value: g.goalType === "numeric" ? g.targetValue ?? null : null,
          unit: g.goalType === "numeric" ? g.unit || null : null,
          progress: 0,
        }))
      )
      .select("id");

    if (goalsError) {
      return { ok: false, error: "Unable to save your initial goals." };
    }

    // 6. Insert optional milestones linked to the created goals
    if (insertedGoals && insertedGoals.length > 0 && input.milestones.length > 0) {
      const milestonesPayload = input.milestones
        .filter(
          (m) =>
            m.title.trim().length >= 2 &&
            m.goalIndex >= 0 &&
            m.goalIndex < insertedGoals.length
        )
        .map((m, idx) => ({
          user_id: user.id,
          goal_id: insertedGoals[m.goalIndex]!.id,
          title: m.title.trim(),
          period_type: "quarter" as const,
          quarter: m.quarter,
          target_date: m.targetDate || null,
          status: "not_started" as const,
          sort_order: idx,
        }));

      if (milestonesPayload.length > 0) {
        const { error: msError } = await supabase
          .from("milestones")
          .insert(milestonesPayload);

        if (msError) {
          return { ok: false, error: "Goals saved, but milestones could not be saved." };
        }
      }
    }
  }

  // 7. Record activity log
  await supabase.from("activity_logs").insert({
    user_id: user.id,
    action: input.markCompleted ? "completed_onboarding" : "saved_onboarding_progress",
    entity_type: "profile",
    entity_id: user.id,
    metadata: {
      step: input.currentStep,
      categories_count: input.categories.length,
      goals_count: validGoals.length,
    },
  });

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function skipOnboardingAction(currentStep: number): Promise<{ ok: boolean }> {
  if (!getSupabaseConfig().isConfigured) {
    return { ok: true };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    await supabase.from("profiles").upsert(
      {
        id: user.id,
        onboarding_step: Math.min(Math.max(currentStep, 1), 8),
        onboarding_completed: false,
      },
      { onConflict: "id" }
    );
    revalidatePath("/");
  }

  return { ok: true };
}
