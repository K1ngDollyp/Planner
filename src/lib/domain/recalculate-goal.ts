import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { calculateGoalProgress, evaluateGoalStatus } from "@/lib/domain/progress";
import type { GoalStatus, GoalType } from "@/types/database";

export async function syncGoalProgressInDb(
  supabase: SupabaseClient,
  userId: string,
  goalId: string,
  todayIso: string
): Promise<void> {
  const [goalRes, milestonesRes, tasksRes] = await Promise.all([
    supabase
      .from("goals")
      .select("id, goal_type, status, current_value, target_value, start_date, target_date")
      .eq("id", goalId)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("milestones")
      .select("id, status")
      .eq("goal_id", goalId)
      .eq("user_id", userId),
    supabase
      .from("tasks")
      .select("id, status, milestone_id")
      .eq("goal_id", goalId)
      .eq("user_id", userId),
  ]);

  const goal = goalRes.data;
  if (!goal) return;

  const progress = calculateGoalProgress({
    goalType: goal.goal_type as GoalType,
    status: goal.status as GoalStatus,
    currentValue: goal.current_value,
    targetValue: goal.target_value,
    milestones: (milestonesRes.data ?? []) as Array<{ id: string; status: "not_started" | "in_progress" | "completed" | "paused" }>,
    tasks: (tasksRes.data ?? []) as Array<{ id: string; status: "backlog" | "todo" | "in_progress" | "completed" | "cancelled"; milestone_id: string | null }>,
  });

  const nextStatus = evaluateGoalStatus({
    currentStatus: goal.status as GoalStatus,
    progress,
    startDate: goal.start_date,
    targetDate: goal.target_date,
    todayIso,
  });

  await supabase
    .from("goals")
    .update({ progress, status: nextStatus })
    .eq("id", goalId)
    .eq("user_id", userId);
}
