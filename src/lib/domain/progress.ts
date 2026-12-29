import type { Goal, GoalStatus, GoalType, Milestone, Task } from "@/types/database";

/**
 * Single source of truth for goal progress and status evaluation.
 * Prevents double-counting across milestones and tasks:
 * - Milestone-based goals compute progress strictly from non-paused milestones if milestones exist;
 *   if no milestones exist yet, they fall back to directly linked non-cancelled tasks.
 * - Numeric goals compute progress strictly from current_value / target_value.
 * - Binary goals are 100% when completed, or derived from linked tasks when in progress, else 0%.
 * - Percentage goals use linked milestones if present, linked tasks if present, or clamped current_value (0-100).
 */
export function calculateGoalProgress(params: {
  goalType: GoalType;
  status: GoalStatus;
  currentValue?: number | null;
  targetValue?: number | null;
  milestones?: Array<Pick<Milestone, "id" | "status">>;
  tasks?: Array<Pick<Task, "id" | "status" | "milestone_id">>;
}): number {
  const { goalType, status, currentValue, targetValue, milestones = [], tasks = [] } = params;

  if (status === "completed" && goalType === "binary") {
    return 100;
  }

  const activeMilestones = milestones.filter((m) => m.status !== "paused");
  const activeTasks = tasks.filter((t) => t.status !== "cancelled");

  if (goalType === "binary") {
    if (status === "completed") return 100;
    if (activeTasks.length > 0) {
      const done = activeTasks.filter((t) => t.status === "completed").length;
      return clampPercent((done / activeTasks.length) * 100);
    }
    return 0;
  }

  if (goalType === "numeric") {
    const target = Number(targetValue ?? 0);
    const current = Number(currentValue ?? 0);
    if (target <= 0) return status === "completed" ? 100 : 0;
    return clampPercent((current / target) * 100);
  }

  if (goalType === "milestone") {
    if (activeMilestones.length > 0) {
      // Calculate each milestone's completion (1 if completed, or task ratio for in-progress milestone without double counting standalone tasks)
      let totalWeight = 0;
      for (const ms of activeMilestones) {
        if (ms.status === "completed") {
          totalWeight += 1;
        } else {
          const msTasks = activeTasks.filter((t) => t.milestone_id === ms.id);
          if (msTasks.length > 0) {
            const doneMsTasks = msTasks.filter((t) => t.status === "completed").length;
            totalWeight += doneMsTasks / msTasks.length;
          }
        }
      }
      return clampPercent((totalWeight / activeMilestones.length) * 100);
    }

    if (activeTasks.length > 0) {
      const done = activeTasks.filter((t) => t.status === "completed").length;
      return clampPercent((done / activeTasks.length) * 100);
    }

    return status === "completed" ? 100 : 0;
  }

  // goalType === "percentage"
  if (activeMilestones.length > 0) {
    const done = activeMilestones.filter((m) => m.status === "completed").length;
    return clampPercent((done / activeMilestones.length) * 100);
  }
  if (activeTasks.length > 0) {
    const done = activeTasks.filter((t) => t.status === "completed").length;
    return clampPercent((done / activeTasks.length) * 100);
  }

  if (currentValue !== null && currentValue !== undefined) {
    return clampPercent(Number(currentValue));
  }

  return status === "completed" ? 100 : 0;
}

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(Math.min(100, Math.max(0, value)));
}

/**
 * Evaluates suggested goal health based on calculated progress and target_date.
 * Respects paused and completed statuses.
 */
export function evaluateGoalStatus(params: {
  currentStatus: GoalStatus;
  progress: number;
  startDate?: string | null;
  targetDate?: string | null;
  todayIso: string;
}): GoalStatus {
  const { currentStatus, progress, startDate, targetDate, todayIso } = params;

  if (currentStatus === "paused") return "paused";
  if (progress >= 100) return "completed";
  if (progress === 0 && currentStatus === "not_started") {
    if (targetDate && targetDate < todayIso) return "at_risk";
    return "not_started";
  }

  if (targetDate) {
    if (targetDate < todayIso && progress < 100) {
      return "at_risk";
    }
    if (startDate && startDate < targetDate && todayIso >= startDate) {
      const startMs = Date.parse(`${startDate}T00:00:00Z`);
      const endMs = Date.parse(`${targetDate}T00:00:00Z`);
      const nowMs = Date.parse(`${todayIso}T00:00:00Z`);
      if (endMs > startMs) {
        const expectedPct = ((nowMs - startMs) / (endMs - startMs)) * 100;
        if (expectedPct - progress >= 35) return "at_risk";
        if (expectedPct - progress >= 18) return "needs_attention";
      }
    }
  }

  return progress > 0 ? "on_track" : currentStatus === "completed" ? "in_progress" : currentStatus;
}

export function summarizeGoalsProgress(goals: Array<Pick<Goal, "status" | "progress" | "is_archived">>) {
  const unarchived = goals.filter((g) => !g.is_archived);
  const activeForAverage = unarchived.filter((g) => g.status !== "paused");
  const overallProgress =
    activeForAverage.length > 0
      ? Math.round(
          activeForAverage.reduce((sum, g) => sum + Number(g.progress ?? 0), 0) /
            activeForAverage.length
        )
      : 0;

  return {
    total: unarchived.length,
    overallProgress,
    completed: unarchived.filter((g) => g.status === "completed").length,
    inProgress: unarchived.filter((g) =>
      ["in_progress", "on_track"].includes(g.status)
    ).length,
    needsAttention: unarchived.filter((g) =>
      ["needs_attention", "at_risk"].includes(g.status)
    ).length,
    paused: unarchived.filter((g) => g.status === "paused").length,
  };
}
