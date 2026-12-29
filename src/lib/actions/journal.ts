"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const upsertJournalEntrySchema = z.object({
  id: z.string().uuid().optional(),
  entryType: z.enum(["daily", "weekly", "monthly", "freeform"]),
  title: z.string().trim().min(2, "Title is required").max(180),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  content: z.record(z.string(), z.string().max(8000)),
  mood: z.string().trim().max(40).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
  relatedGoalIds: z.array(z.string().uuid()).max(20).default([]),
});

export type UpsertJournalEntryInput = z.infer<typeof upsertJournalEntrySchema>;

async function requireJournalAuth() {
  if (!getSupabaseConfig().isConfigured) {
    return { error: "Supabase is not configured. Add keys in .env.local." as const };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Please sign in to access your private journal." as const };
  }
  return { supabase, user };
}

export async function upsertJournalEntryAction(
  rawInput: UpsertJournalEntryInput
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const parsed = upsertJournalEntrySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid journal entry",
    };
  }

  const ctx = await requireJournalAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const input = parsed.data;
  const payload = {
    user_id: ctx.user.id,
    entry_type: input.entryType,
    title: input.title,
    entry_date: input.entryDate,
    content: input.content,
    mood: input.mood || null,
    tags: input.tags,
    related_goal_ids: input.relatedGoalIds,
  };

  if (input.id) {
    const { error } = await ctx.supabase
      .from("journal_entries")
      .update(payload)
      .eq("id", input.id)
      .eq("user_id", ctx.user.id);

    if (error) return { ok: false, error: "Unable to update journal entry." };
    revalidatePath("/journal");
    revalidatePath("/planner");
    return { ok: true, id: input.id };
  }

  const { data, error } = await ctx.supabase
    .from("journal_entries")
    .insert(payload)
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: "Unable to save journal entry." };
  }

  revalidatePath("/journal");
  revalidatePath("/planner");
  return { ok: true, id: data.id };
}

export async function deleteJournalEntryAction(
  entryId: string
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireJournalAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase
    .from("journal_entries")
    .delete()
    .eq("id", entryId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to delete journal entry." };

  revalidatePath("/journal");
  revalidatePath("/planner");
  return { ok: true };
}
