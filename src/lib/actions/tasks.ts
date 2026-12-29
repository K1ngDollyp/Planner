"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  computeNextRecurrenceDate,
  getTodayInTimezone,
} from "@/lib/domain/dates";
import { syncGoalProgressInDb } from "@/lib/domain/recalculate-goal";
import {
  bulkTasksActionSchema,
  saveDailyPlanNoteSchema,
  upsertTaskSchema,
  type BulkTasksActionInput,
  type SaveDailyPlanNoteInput,
  type UpsertTaskInput,
} from "@/lib/validation/tasks";
import type { TaskStatus } from "@/types/database";

async function requireAuth() {
  if (!getSupabaseConfig().isConfigured) {
    return { error: "Supabase is not configured. Add keys to .env.local." as const };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Please sign in to manage tasks." as const };
  }
  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();

  const todayIso = getTodayInTimezone(profile?.timezone ?? "Africa/Lagos");
  return { supabase, user, todayIso };
}

export async function upsertTaskAction(
  rawInput: UpsertTaskInput
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const parsed = upsertTaskSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid task" };
  }

  const ctx = await requireAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const input = parsed.data;
  const nowIso = new Date().toISOString();

  // Enforce max 3 top priorities per scheduled date
  if (input.isTopPriority && input.scheduledDate) {
    let query = ctx.supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("user_id", ctx.user.id)
      .eq("scheduled_date", input.scheduledDate)
      .eq("is_top_priority", true)
      .neq("status", "cancelled");

    if (input.id) {
      query = query.neq("id", input.id);
    }
    const { count } = await query;
    if ((count ?? 0) >= 3) {
      return {
        ok: false,
        error: "You already have 3 top priorities set for that day. Keep your focus sharp.",
      };
    }
  }

  let previousGoalId: string | null = null;
  let previousStatus: string | null = null;
  let previousScheduledDate: string | null = null;
  let currentRescheduledCount = 0;

  if (input.id) {
    const { data: existing } = await ctx.supabase
      .from("tasks")
      .select("goal_id, status, scheduled_date, rescheduled_count")
      .eq("id", input.id)
      .eq("user_id", ctx.user.id)
      .maybeSingle();

    if (!existing) return { ok: false, error: "Task not found." };
    previousGoalId = existing.goal_id;
    previousStatus = existing.status;
    previousScheduledDate = existing.scheduled_date;
    currentRescheduledCount = Number(existing.rescheduled_count ?? 0);
  }

  const didReschedule =
    Boolean(input.id) &&
    Boolean(previousScheduledDate) &&
    Boolean(input.scheduledDate) &&
    previousScheduledDate !== input.scheduledDate &&
    input.status !== "completed";

  const payload = {
    user_id: ctx.user.id,
    goal_id: input.goalId || null,
    project_id: input.projectId || null,
    milestone_id: input.milestoneId || null,
    title: input.title,
    description: input.description || null,
    priority: input.priority,
    status: input.status,
    due_date: input.dueDate || null,
    scheduled_date: input.scheduledDate || null,
    scheduled_start_time: input.scheduledStartTime || null,
    scheduled_end_time: input.scheduledEndTime || null,
    estimated_minutes: input.estimatedMinutes ?? null,
    actual_minutes: input.actualMinutes ?? null,
    tags: input.tags,
    notes: input.notes || null,
    recurrence_rule: input.recurrenceRule || null,
    is_top_priority: input.isTopPriority,
    rescheduled_count: didReschedule
      ? currentRescheduledCount + 1
      : currentRescheduledCount,
    completed_at: input.status === "completed" ? nowIso : null,
  };

  let savedId = input.id;

  if (input.id) {
    const { error } = await ctx.supabase
      .from("tasks")
      .update(payload)
      .eq("id", input.id)
      .eq("user_id", ctx.user.id);

    if (error) return { ok: false, error: "Unable to update task." };

    if (didReschedule) {
      await ctx.supabase.from("activity_logs").insert({
        user_id: ctx.user.id,
        action: "rescheduled_task",
        entity_type: "task",
        entity_id: input.id,
        metadata: {
          title: input.title,
          from_date: previousScheduledDate,
          to_date: input.scheduledDate,
        },
      });
    }
  } else {
    const { data, error } = await ctx.supabase
      .from("tasks")
      .insert(payload)
      .select("id")
      .single();

    if (error || !data) return { ok: false, error: "Unable to create task." };
    savedId = data.id;
  }

  // Spawn next occurrence if transitioning to completed and recurrenceRule is set
  const transitionedToCompleted =
    input.status === "completed" && previousStatus !== "completed";

  if (transitionedToCompleted && input.recurrenceRule) {
    const baseDate = input.scheduledDate || input.dueDate || ctx.todayIso;
    const nextDate = computeNextRecurrenceDate(baseDate, input.recurrenceRule);
    if (nextDate) {
      await ctx.supabase.from("tasks").insert({
        user_id: ctx.user.id,
        goal_id: input.goalId || null,
        project_id: input.projectId || null,
        milestone_id: input.milestoneId || null,
        title: input.title,
        description: input.description || null,
        priority: input.priority,
        status: "todo",
        due_date: input.dueDate ? nextDate : null,
        scheduled_date: input.scheduledDate ? nextDate : null,
        scheduled_start_time: input.scheduledStartTime || null,
        scheduled_end_time: input.scheduledEndTime || null,
        estimated_minutes: input.estimatedMinutes ?? null,
        tags: input.tags,
        notes: input.notes || null,
        recurrence_rule: input.recurrenceRule,
        is_top_priority: false,
      });
    }
  }

  // Sync linked goal progress
  const goalsToSync = new Set<string>();
  if (previousGoalId) goalsToSync.add(previousGoalId);
  if (input.goalId) goalsToSync.add(input.goalId);
  for (const gid of goalsToSync) {
    await syncGoalProgressInDb(ctx.supabase, ctx.user.id, gid, ctx.todayIso);
  }

  revalidatePath("/planner");
  revalidatePath("/goals");
  revalidatePath("/");
  return { ok: true, id: savedId };
}

export async function quickUpdateTaskStatusAction(
  taskId: string,
  nextStatus: TaskStatus
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { data: task } = await ctx.supabase
    .from("tasks")
    .select("*")
    .eq("id", taskId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!task) return { ok: false, error: "Task not found." };

  const wasCompleted = task.status === "completed";
  const { error } = await ctx.supabase
    .from("tasks")
    .update({
      status: nextStatus,
      completed_at: nextStatus === "completed" ? new Date().toISOString() : null,
    })
    .eq("id", taskId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to update task status." };

  if (nextStatus === "completed" && !wasCompleted && task.recurrence_rule) {
    const baseDate = task.scheduled_date || task.due_date || ctx.todayIso;
    const nextDate = computeNextRecurrenceDate(baseDate, task.recurrence_rule);
    if (nextDate) {
      await ctx.supabase.from("tasks").insert({
        user_id: ctx.user.id,
        goal_id: task.goal_id,
        project_id: task.project_id,
        milestone_id: task.milestone_id,
        title: task.title,
        description: task.description,
        priority: task.priority,
        status: "todo",
        due_date: task.due_date ? nextDate : null,
        scheduled_date: task.scheduled_date ? nextDate : null,
        scheduled_start_time: task.scheduled_start_time,
        scheduled_end_time: task.scheduled_end_time,
        estimated_minutes: task.estimated_minutes,
        tags: task.tags ?? [],
        notes: task.notes,
        recurrence_rule: task.recurrence_rule,
        is_top_priority: false,
      });
    }
  }

  if (task.goal_id) {
    await syncGoalProgressInDb(
      ctx.supabase,
      ctx.user.id,
      task.goal_id,
      ctx.todayIso
    );
  }

  revalidatePath("/planner");
  revalidatePath("/goals");
  revalidatePath("/");
  return { ok: true };
}

export async function scheduleOrRescheduleTaskAction(params: {
  taskId: string;
  scheduledDate: string | null;
  scheduledStartTime?: string | null;
  scheduledEndTime?: string | null;
  isTopPriority?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { data: existing } = await ctx.supabase
    .from("tasks")
    .select("id, title, status, scheduled_date, rescheduled_count, is_top_priority")
    .eq("id", params.taskId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!existing) return { ok: false, error: "Task not found." };

  const nextTop =
    params.isTopPriority !== undefined
      ? params.isTopPriority
      : existing.is_top_priority;

  if (nextTop && params.scheduledDate) {
    const { count } = await ctx.supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("user_id", ctx.user.id)
      .eq("scheduled_date", params.scheduledDate)
      .eq("is_top_priority", true)
      .neq("id", existing.id)
      .neq("status", "cancelled");

    if ((count ?? 0) >= 3) {
      return {
        ok: false,
        error: "Maximum of 3 top priorities per day reached.",
      };
    }
  }

  const isMovingDate =
    Boolean(existing.scheduled_date) &&
    Boolean(params.scheduledDate) &&
    existing.scheduled_date !== params.scheduledDate &&
    existing.status !== "completed";

  const updateData: Record<string, unknown> = {
    scheduled_date: params.scheduledDate,
    is_top_priority: nextTop,
    rescheduled_count: isMovingDate
      ? Number(existing.rescheduled_count ?? 0) + 1
      : Number(existing.rescheduled_count ?? 0),
  };

  if (params.scheduledStartTime !== undefined) {
    updateData.scheduled_start_time = params.scheduledStartTime;
  }
  if (params.scheduledEndTime !== undefined) {
    updateData.scheduled_end_time = params.scheduledEndTime;
  }

  const { error } = await ctx.supabase
    .from("tasks")
    .update(updateData)
    .eq("id", existing.id)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to schedule task." };

  if (isMovingDate) {
    await ctx.supabase.from("activity_logs").insert({
      user_id: ctx.user.id,
      action: "rescheduled_task",
      entity_type: "task",
      entity_id: existing.id,
      metadata: {
        title: existing.title,
        from_date: existing.scheduled_date,
        to_date: params.scheduledDate,
      },
    });
  }

  revalidatePath("/planner");
  revalidatePath("/");
  return { ok: true };
}

export async function moveUnfinishedTasksAction(
  fromDate: string,
  toDate: string
): Promise<{ ok: boolean; movedCount?: number; error?: string }> {
  if (fromDate === toDate) {
    return { ok: false, error: "Choose a different target date." };
  }

  const ctx = await requireAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { data: unfinished } = await ctx.supabase
    .from("tasks")
    .select("id, title, rescheduled_count")
    .eq("user_id", ctx.user.id)
    .eq("scheduled_date", fromDate)
    .in("status", ["backlog", "todo", "in_progress"]);

  if (!unfinished || unfinished.length === 0) {
    return { ok: true, movedCount: 0 };
  }

  await Promise.all(
    unfinished.map((t) =>
      ctx.supabase
        .from("tasks")
        .update({
          scheduled_date: toDate,
          is_top_priority: false,
          rescheduled_count: Number(t.rescheduled_count ?? 0) + 1,
        })
        .eq("id", t.id)
        .eq("user_id", ctx.user.id)
    )
  );

  await ctx.supabase.from("activity_logs").insert({
    user_id: ctx.user.id,
    action: "moved_unfinished_tasks",
    entity_type: "task",
    metadata: {
      from_date: fromDate,
      to_date: toDate,
      count: unfinished.length,
      task_ids: unfinished.map((t) => t.id),
    },
  });

  revalidatePath("/planner");
  revalidatePath("/");
  return { ok: true, movedCount: unfinished.length };
}

export async function bulkTasksAction(
  rawInput: BulkTasksActionInput
): Promise<{ ok: boolean; error?: string }> {
  const parsed = bulkTasksActionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: "Invalid bulk action request." };
  }

  const ctx = await requireAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { taskIds, operation, status, scheduledDate } = parsed.data;

  const { data: affected } = await ctx.supabase
    .from("tasks")
    .select("id, goal_id")
    .eq("user_id", ctx.user.id)
    .in("id", taskIds);

  if (operation === "delete") {
    const { error } = await ctx.supabase
      .from("tasks")
      .delete()
      .eq("user_id", ctx.user.id)
      .in("id", taskIds);
    if (error) return { ok: false, error: "Unable to delete selected tasks." };
  } else if (operation === "complete") {
    const { error } = await ctx.supabase
      .from("tasks")
      .update({ status: "completed", completed_at: new Date().toISOString() })
      .eq("user_id", ctx.user.id)
      .in("id", taskIds);
    if (error) return { ok: false, error: "Unable to complete selected tasks." };
  } else if (operation === "status" && status) {
    const { error } = await ctx.supabase
      .from("tasks")
      .update({
        status,
        completed_at: status === "completed" ? new Date().toISOString() : null,
      })
      .eq("user_id", ctx.user.id)
      .in("id", taskIds);
    if (error) return { ok: false, error: "Unable to update task statuses." };
  } else if (operation === "reschedule") {
    const { error } = await ctx.supabase
      .from("tasks")
      .update({ scheduled_date: scheduledDate || null, is_top_priority: false })
      .eq("user_id", ctx.user.id)
      .in("id", taskIds);
    if (error) return { ok: false, error: "Unable to reschedule selected tasks." };
  }

  const goalIds = new Set(
    (affected ?? [])
      .map((t) => t.goal_id as string | null)
      .filter((id): id is string => Boolean(id))
  );
  for (const gid of goalIds) {
    await syncGoalProgressInDb(ctx.supabase, ctx.user.id, gid, ctx.todayIso);
  }

  revalidatePath("/planner");
  revalidatePath("/goals");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteTaskAction(
  taskId: string
): Promise<{ ok: boolean; error?: string }> {
  return bulkTasksAction({ taskIds: [taskId], operation: "delete" });
}

export async function addSubtaskAction(
  taskId: string,
  title: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanTitle = title.trim();
  if (!cleanTitle) return { ok: false, error: "Subtask title required." };

  const ctx = await requireAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { data: task } = await ctx.supabase
    .from("tasks")
    .select("id")
    .eq("id", taskId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!task) return { ok: false, error: "Parent task not found." };

  const { count } = await ctx.supabase
    .from("subtasks")
    .select("id", { count: "exact", head: true })
    .eq("task_id", taskId)
    .eq("user_id", ctx.user.id);

  const { error } = await ctx.supabase.from("subtasks").insert({
    user_id: ctx.user.id,
    task_id: taskId,
    title: cleanTitle,
    sort_order: count ?? 0,
  });

  if (error) return { ok: false, error: "Unable to add subtask." };
  revalidatePath("/planner");
  return { ok: true };
}

export async function toggleSubtaskAction(
  subtaskId: string,
  completed: boolean
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase
    .from("subtasks")
    .update({ is_completed: completed })
    .eq("id", subtaskId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to update subtask." };
  revalidatePath("/planner");
  return { ok: true };
}

export async function deleteSubtaskAction(
  subtaskId: string
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase
    .from("subtasks")
    .delete()
    .eq("id", subtaskId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to delete subtask." };
  revalidatePath("/planner");
  return { ok: true };
}

export async function saveDailyPlanNoteAction(
  rawInput: SaveDailyPlanNoteInput
): Promise<{ ok: boolean; error?: string }> {
  const parsed = saveDailyPlanNoteSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: "Invalid daily note." };
  }

  const ctx = await requireAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { planDate, notes, accomplished, improve, tomorrow } = parsed.data;

  const { data: existing } = await ctx.supabase
    .from("journal_entries")
    .select("id, content")
    .eq("user_id", ctx.user.id)
    .eq("entry_type", "daily")
    .eq("entry_date", planDate)
    .maybeSingle();

  const mergedContent = {
    ...(typeof existing?.content === "object" && existing?.content !== null
      ? existing.content
      : {}),
    notes: notes ?? "",
    accomplished: accomplished ?? "",
    improve: improve ?? "",
    tomorrow: tomorrow ?? "",
  };

  if (existing) {
    const { error } = await ctx.supabase
      .from("journal_entries")
      .update({ content: mergedContent })
      .eq("id", existing.id)
      .eq("user_id", ctx.user.id);
    if (error) return { ok: false, error: "Unable to save daily reflection." };
  } else {
    const { error } = await ctx.supabase.from("journal_entries").insert({
      user_id: ctx.user.id,
      entry_type: "daily",
      entry_date: planDate,
      title: `Daily Plan & Reflection — ${planDate}`,
      content: mergedContent,
    });
    if (error) return { ok: false, error: "Unable to create daily reflection." };
  }

  revalidatePath("/planner");
  revalidatePath("/journal");
  return { ok: true };
}
