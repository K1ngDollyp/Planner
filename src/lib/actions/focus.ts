"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const recordFocusSessionSchema = z.object({
  mode: z.enum(["pomodoro", "custom", "short_break", "long_break"]),
  plannedMinutes: z.number().int().min(1).max(480),
  actualMinutes: z.number().int().min(1).max(480),
  status: z.enum(["completed", "cancelled"]).default("completed"),
  goalId: z.string().uuid().nullable().optional(),
  projectId: z.string().uuid().nullable().optional(),
  taskId: z.string().uuid().nullable().optional(),
  startedAt: z.string(),
});

export type RecordFocusSessionInput = z.infer<typeof recordFocusSessionSchema>;

export async function recordFocusSessionAction(
  rawInput: RecordFocusSessionInput
): Promise<{ ok: boolean; error?: string }> {
  if (!getSupabaseConfig().isConfigured) {
    return {
      ok: false,
      error: "Supabase is not configured. Add keys to .env.local to persist sessions.",
    };
  }

  const parsed = recordFocusSessionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: "Invalid focus session data." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Please sign in to save focus sessions." };
  }

  const input = parsed.data;

  const { error } = await supabase.from("focus_sessions").insert({
    user_id: user.id,
    goal_id: input.goalId || null,
    project_id: input.projectId || null,
    task_id: input.taskId || null,
    mode: input.mode,
    planned_minutes: input.plannedMinutes,
    actual_minutes: input.actualMinutes,
    status: input.status,
    started_at: input.startedAt,
    ended_at: new Date().toISOString(),
  });

  if (error) {
    return { ok: false, error: "Unable to record focus session." };
  }

  // Increment linked task's actual_minutes when a work block finishes
  if (
    input.taskId &&
    input.status === "completed" &&
    (input.mode === "pomodoro" || input.mode === "custom")
  ) {
    const { data: task } = await supabase
      .from("tasks")
      .select("id, actual_minutes")
      .eq("id", input.taskId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (task) {
      await supabase
        .from("tasks")
        .update({
          actual_minutes:
            Number(task.actual_minutes ?? 0) + input.actualMinutes,
        })
        .eq("id", task.id)
        .eq("user_id", user.id);
    }
  }

  revalidatePath("/focus");
  revalidatePath("/planner");
  revalidatePath("/analytics");
  revalidatePath("/");
  return { ok: true };
}
