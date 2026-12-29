"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getTodayInTimezone, getWeekStartIso } from "@/lib/domain/dates";
import {
  buildGroundedWorkspaceFacts,
  type AssistantProposedAction,
} from "@/lib/domain/assistant-context";
import { queryAiAssistant } from "@/lib/ai/provider";
import type {
  FocusSession,
  Goal,
  Habit,
  HabitLog,
  Milestone,
  Task,
} from "@/types/database";

const askAssistantSchema = z.object({
  prompt: z.string().trim().min(2, "Enter a question or planning request").max(1500),
});

export async function askAssistantAction(rawPrompt: string): Promise<{
  ok: boolean;
  error?: string;
  reply?: {
    providerUsed: string;
    isLiveLlm: boolean;
    verifiedFactsSection: string;
    recommendationsSection: string;
    proposedAction: AssistantProposedAction | null;
  };
}> {
  const parsed = askAssistantSchema.safeParse({ prompt: rawPrompt });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid prompt",
    };
  }

  const fallbackToday = getTodayInTimezone("Africa/Lagos");
  const fallbackWeek = getWeekStartIso(fallbackToday, 1);

  if (!getSupabaseConfig().isConfigured) {
    const emptyFacts = buildGroundedWorkspaceFacts({
      todayIso: fallbackToday,
      weekStartIso: fallbackWeek,
      goals: [],
      milestones: [],
      tasks: [],
      habits: [],
      habitLogs: [],
      focusSessions: [],
    });
    const reply = await queryAiAssistant({
      userPrompt: parsed.data.prompt,
      facts: emptyFacts,
    });
    return { ok: true, reply };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Please sign in to query your workspace data." };
  }

  const [
    profileRes,
    goalsRes,
    milestonesRes,
    tasksRes,
    habitsRes,
    habitLogsRes,
    focusRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("timezone, week_start")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.from("goals").select("*").eq("user_id", user.id),
    supabase.from("milestones").select("*").eq("user_id", user.id),
    supabase
      .from("tasks")
      .select(
        "id, goal_id, title, status, priority, is_top_priority, due_date, scheduled_date, completed_at"
      )
      .eq("user_id", user.id),
    supabase.from("habits").select("*").eq("user_id", user.id),
    supabase
      .from("habit_logs")
      .select("*")
      .eq("user_id", user.id)
      .limit(800),
    supabase
      .from("focus_sessions")
      .select("*")
      .eq("user_id", user.id)
      .limit(300),
  ]);

  const todayIso = getTodayInTimezone(
    profileRes.data?.timezone ?? "Africa/Lagos"
  );
  const weekStartIso = getWeekStartIso(
    todayIso,
    profileRes.data?.week_start ?? 1
  );

  const facts = buildGroundedWorkspaceFacts({
    todayIso,
    weekStartIso,
    goals: (goalsRes.data as Goal[]) ?? [],
    milestones: (milestonesRes.data as Milestone[]) ?? [],
    tasks: (tasksRes.data as Task[]) ?? [],
    habits: ((habitsRes.data as Habit[]) ?? []).map((h) => ({
      ...h,
      days_of_week: Array.isArray(h.days_of_week) ? h.days_of_week : [],
    })),
    habitLogs: (habitLogsRes.data as HabitLog[]) ?? [],
    focusSessions: (focusRes.data as FocusSession[]) ?? [],
  });

  const reply = await queryAiAssistant({
    userPrompt: parsed.data.prompt,
    facts,
  });

  return { ok: true, reply };
}

const confirmProposalSchema = z.object({
  kind: z.enum(["goal_breakdown", "create_tasks"]),
  summary: z.string(),
  goalDraft: z
    .object({
      title: z.string().trim().min(2).max(180),
      motivation: z.string().trim().max(1000),
      priority: z.enum(["critical", "high", "medium", "low"]),
      targetDate: z.string(),
      milestones: z
        .array(
          z.object({
            title: z.string().trim().min(2).max(180),
            quarter: z.number().int().min(1).max(4),
          })
        )
        .max(12),
    })
    .optional(),
  taskDrafts: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(200),
        priority: z.enum(["critical", "high", "medium", "low"]),
        scheduledDate: z.string(),
        goalId: z.string().uuid().nullable().optional(),
      })
    )
    .max(15)
    .optional(),
});

/**
 * Invoked ONLY when the user explicitly clicks "Confirm & Apply to Workspace".
 */
export async function applyConfirmedAssistantProposalAction(
  rawProposal: AssistantProposedAction
): Promise<{ ok: boolean; message?: string; error?: string }> {
  if (!getSupabaseConfig().isConfigured) {
    return {
      ok: false,
      error: "Connect Supabase in .env.local to apply proposed records.",
    };
  }

  const parsed = confirmProposalSchema.safeParse(rawProposal);
  if (!parsed.success) {
    return { ok: false, error: "Invalid proposal payload." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Please sign in to apply changes." };
  }

  const proposal = parsed.data;

  if (proposal.kind === "goal_breakdown" && proposal.goalDraft) {
    const { data: createdGoal, error: goalErr } = await supabase
      .from("goals")
      .insert({
        user_id: user.id,
        title: proposal.goalDraft.title,
        motivation: proposal.goalDraft.motivation || null,
        goal_type: "milestone",
        priority: proposal.goalDraft.priority,
        status: "not_started",
        start_date: "2027-01-01",
        target_date: proposal.goalDraft.targetDate || "2027-12-31",
        progress: 0,
      })
      .select("id")
      .single();

    if (goalErr || !createdGoal) {
      return { ok: false, error: "Unable to create proposed goal." };
    }

    if (proposal.goalDraft.milestones.length > 0) {
      await supabase.from("milestones").insert(
        proposal.goalDraft.milestones.map((m, idx) => ({
          user_id: user.id,
          goal_id: createdGoal.id,
          title: m.title,
          period_type: "quarter",
          quarter: m.quarter,
          status: "not_started",
          sort_order: idx,
        }))
      );
    }

    revalidatePath("/goals");
    revalidatePath("/");
    return {
      ok: true,
      message: `Created goal "${proposal.goalDraft.title}" with ${proposal.goalDraft.milestones.length} milestone(s).`,
    };
  }

  if (
    proposal.kind === "create_tasks" &&
    proposal.taskDrafts &&
    proposal.taskDrafts.length > 0
  ) {
    const { error: taskErr } = await supabase.from("tasks").insert(
      proposal.taskDrafts.map((t) => ({
        user_id: user.id,
        goal_id: t.goalId || null,
        title: t.title,
        priority: t.priority,
        status: "todo",
        scheduled_date: t.scheduledDate || null,
      }))
    );

    if (taskErr) {
      return { ok: false, error: "Unable to create proposed tasks." };
    }

    revalidatePath("/planner");
    revalidatePath("/");
    return {
      ok: true,
      message: `Scheduled ${proposal.taskDrafts.length} confirmed task(s) in your planner.`,
    };
  }

  return { ok: false, error: "Nothing to apply." };
}
