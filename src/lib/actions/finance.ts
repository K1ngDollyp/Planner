"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const upsertFinancialGoalSchema = z.object({
  id: z.string().uuid().optional(),
  goalId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2, "Title is required").max(160),
  targetType: z.enum(["savings", "income", "expense"]),
  targetAmount: z.number().positive("Target amount must be greater than 0"),
  currency: z.string().trim().min(3).max(5).default("NGN"),
  targetDate: z.string().nullable().optional(),
  notes: z.string().trim().max(2000).optional(),
});

const addContributionSchema = z.object({
  financialGoalId: z.string().uuid(),
  amount: z.number().positive("Contribution must be greater than 0"),
  contributionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().trim().max(300).optional(),
});

async function requireFinanceAuth() {
  if (!getSupabaseConfig().isConfigured) {
    return { error: "Supabase is not configured. Add keys in .env.local." as const };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Please sign in to manage financial targets." as const };
  }
  return { supabase, user };
}

async function recalculateFinancialGoalAmount(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  financialGoalId: string
) {
  const { data: rows } = await supabase
    .from("financial_contributions")
    .select("amount")
    .eq("financial_goal_id", financialGoalId)
    .eq("user_id", userId);

  const total = (rows ?? []).reduce(
    (sum, r) => sum + Number(r.amount ?? 0),
    0
  );

  await supabase
    .from("financial_goals")
    .update({ current_amount: Math.max(0, total) })
    .eq("id", financialGoalId)
    .eq("user_id", userId);
}

export async function upsertFinancialGoalAction(
  rawInput: z.infer<typeof upsertFinancialGoalSchema>
): Promise<{ ok: boolean; error?: string }> {
  const parsed = upsertFinancialGoalSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid financial target",
    };
  }

  const ctx = await requireFinanceAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const input = parsed.data;
  const payload = {
    user_id: ctx.user.id,
    goal_id: input.goalId || null,
    title: input.title,
    target_type: input.targetType,
    target_amount: input.targetAmount,
    currency: input.currency.toUpperCase(),
    target_date: input.targetDate || null,
    notes: input.notes || null,
  };

  if (input.id) {
    const { error } = await ctx.supabase
      .from("financial_goals")
      .update(payload)
      .eq("id", input.id)
      .eq("user_id", ctx.user.id);
    if (error) return { ok: false, error: "Unable to update financial target." };
  } else {
    const { error } = await ctx.supabase
      .from("financial_goals")
      .insert({ ...payload, current_amount: 0 });
    if (error) return { ok: false, error: "Unable to create financial target." };
  }

  revalidatePath("/finance");
  return { ok: true };
}

export async function addFinancialContributionAction(
  rawInput: z.infer<typeof addContributionSchema>
): Promise<{ ok: boolean; error?: string }> {
  const parsed = addContributionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid contribution",
    };
  }

  const ctx = await requireFinanceAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { financialGoalId, amount, contributionDate, note } = parsed.data;

  // Verify ownership
  const { data: fg } = await ctx.supabase
    .from("financial_goals")
    .select("id")
    .eq("id", financialGoalId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!fg) return { ok: false, error: "Financial target not found." };

  const { error } = await ctx.supabase.from("financial_contributions").insert({
    user_id: ctx.user.id,
    financial_goal_id: financialGoalId,
    amount,
    contribution_date: contributionDate,
    note: note || null,
  });

  if (error) return { ok: false, error: "Unable to log contribution." };

  await recalculateFinancialGoalAmount(
    ctx.supabase,
    ctx.user.id,
    financialGoalId
  );

  revalidatePath("/finance");
  return { ok: true };
}

export async function deleteFinancialContributionAction(
  contributionId: string
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireFinanceAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { data: contrib } = await ctx.supabase
    .from("financial_contributions")
    .select("id, financial_goal_id")
    .eq("id", contributionId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!contrib) return { ok: false, error: "Contribution not found." };

  await ctx.supabase
    .from("financial_contributions")
    .delete()
    .eq("id", contributionId)
    .eq("user_id", ctx.user.id);

  await recalculateFinancialGoalAmount(
    ctx.supabase,
    ctx.user.id,
    contrib.financial_goal_id
  );

  revalidatePath("/finance");
  return { ok: true };
}

export async function deleteFinancialGoalAction(
  financialGoalId: string
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireFinanceAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase
    .from("financial_goals")
    .delete()
    .eq("id", financialGoalId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to delete financial target." };

  revalidatePath("/finance");
  return { ok: true };
}
