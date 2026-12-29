"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/env";
import {
  updateSettingsSchema,
  type UpdateSettingsInput,
} from "@/lib/validation/onboarding";

export async function signOutAction() {
  if (!getSupabaseConfig().isConfigured) {
    redirect("/login");
  }

  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function updateSettingsAction(
  rawInput: UpdateSettingsInput
): Promise<{ ok: boolean; error?: string }> {
  if (!getSupabaseConfig().isConfigured) {
    return {
      ok: false,
      error: "Supabase is not configured. Add your environment variables first.",
    };
  }

  const parsed = updateSettingsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid settings input.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "You must be signed in to update settings." };
  }

  const input = parsed.data;

  const { error: profileError } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      full_name: input.fullName || null,
      timezone: input.timezone,
      currency: input.currency.toUpperCase(),
      secondary_currency: input.secondaryCurrency
        ? input.secondaryCurrency.toUpperCase()
        : null,
      week_start: input.weekStart,
      work_start_time: input.workStartTime,
      work_end_time: input.workEndTime,
    },
    { onConflict: "id" }
  );

  if (profileError) {
    return { ok: false, error: "Failed to save profile preferences." };
  }

  const { error: prefsError } = await supabase.from("user_preferences").upsert(
    {
      user_id: user.id,
      theme: input.theme,
      notifications_enabled: input.notificationsEnabled,
      deadline_reminders: input.deadlineReminders,
      habit_reminders: input.habitReminders,
      review_reminders: input.reviewReminders,
      streak_display_enabled: input.streakDisplayEnabled,
    },
    { onConflict: "user_id" }
  );

  if (prefsError) {
    return { ok: false, error: "Failed to save notification and theme preferences." };
  }

  revalidatePath("/settings");
  revalidatePath("/");
  return { ok: true };
}
