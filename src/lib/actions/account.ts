"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const dashboardLayoutSchema = z.object({
  order: z.array(z.enum(["overview", "priorities_week", "milestones_habits"])).max(5),
  hidden: z.array(z.enum(["overview", "priorities_week", "milestones_habits"])).max(5),
});

export async function saveDashboardLayoutAction(
  rawLayout: z.infer<typeof dashboardLayoutSchema>
): Promise<{ ok: boolean; error?: string }> {
  if (!getSupabaseConfig().isConfigured) {
    return { ok: true };
  }

  const parsed = dashboardLayoutSchema.safeParse(rawLayout);
  if (!parsed.success) {
    return { ok: false, error: "Invalid dashboard layout." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: "Unauthorized" };

  // Store as array of visible widget keys in user_preferences.dashboard_layout
  const visibleOrdered = parsed.data.order.filter(
    (k) => !parsed.data.hidden.includes(k)
  );

  const { error } = await supabase.from("user_preferences").upsert(
    {
      user_id: user.id,
      dashboard_layout: visibleOrdered,
    },
    { onConflict: "user_id" }
  );

  if (error) return { ok: false, error: "Unable to save dashboard layout." };
  revalidatePath("/");
  return { ok: true };
}

export async function deleteAccountAction(
  confirmationPhrase: string
): Promise<{ ok: boolean; error?: string }> {
  if (confirmationPhrase.trim() !== "DELETE MY ACCOUNT") {
    return {
      ok: false,
      error: 'Type "DELETE MY ACCOUNT" exactly to confirm permanent deletion.',
    };
  }

  const config = getSupabaseConfig();
  if (!config.isConfigured) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "You must be signed in to delete your account." };
  }

  // 1. Clean up any uploaded vision-board storage objects owned by this user
  const { data: storageFiles } = await supabase.storage
    .from("vision-board")
    .list(user.id, { limit: 500 });

  if (storageFiles && storageFiles.length > 0) {
    const paths = storageFiles.map((f) => `${user.id}/${f.name}`);
    await supabase.storage.from("vision-board").remove(paths);
  }

  // 2. If server-only admin key is configured, permanently delete auth.users (cascades all 22 tables)
  const serviceKey =
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (serviceKey) {
    const admin = createAdminClient(config.url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    await supabase.auth.signOut();
    const { error: deleteErr } = await admin.auth.admin.deleteUser(user.id);
    if (deleteErr) {
      return { ok: false, error: "Unable to delete authentication account." };
    }
    redirect("/login");
  }

  // 3. Fallback when only publishable key is present: purge all user-owned rows under RLS and sign out
  const userOwnedTables = [
    "activity_logs",
    "notifications",
    "vision_board_items",
    "monthly_reviews",
    "weekly_reviews",
    "resources",
    "financial_contributions",
    "financial_goals",
    "journal_entries",
    "focus_sessions",
    "habit_logs",
    "habits",
    "subtasks",
    "tasks",
    "projects",
    "milestones",
    "goal_metrics",
    "goals",
    "annual_visions",
    "life_categories",
    "user_preferences",
  ] as const;

  for (const table of userOwnedTables) {
    await supabase.from(table).delete().eq("user_id", user.id);
  }
  await supabase.from("profiles").delete().eq("id", user.id);

  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
