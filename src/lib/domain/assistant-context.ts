import type {
  FocusSession,
  Goal,
  Habit,
  HabitLog,
  Milestone,
  Task,
} from "@/types/database";
import { addDaysIso, parseIsoDate } from "./dates.ts";
import { computeWeeklyReviewSummary } from "./reviews.ts";

export interface GroundedWorkspaceFacts {
  todayIso: string;
  weekStartIso: string;
  currentQuarter: 1 | 2 | 3 | 4;
  activeGoalsCount: number;
  overallGoalProgressPct: number;
  goalsNeedingAttention: Array<{
    id: string;
    title: string;
    status: string;
    progress: number;
    targetDate: string | null;
  }>;
  neglectedGoals: Array<{
    id: string;
    title: string;
    progress: number;
    reason: string;
  }>;
  thisWeekAccomplishments: {
    completedTasksCount: number;
    completedTaskTitles: string[];
    focusMinutes: number;
    habitConsistencyPct: number;
  };
  quarterProgress: {
    quarter: number;
    quarterMilestonesCompleted: number;
    quarterMilestonesTotal: number;
    overallGoalProgressPct: number;
  };
  tomorrowCandidates: Array<{
    id: string;
    title: string;
    priority: string;
    dueDate: string | null;
  }>;
}

export interface AssistantProposedAction {
  kind: "goal_breakdown" | "create_tasks";
  summary: string;
  goalDraft?: {
    title: string;
    motivation: string;
    priority: "critical" | "high" | "medium" | "low";
    targetDate: string;
    milestones: Array<{ title: string; quarter: 1 | 2 | 3 | 4 }>;
  };
  taskDrafts?: Array<{
    title: string;
    priority: "critical" | "high" | "medium" | "low";
    scheduledDate: string;
    goalId?: string | null;
  }>;
}

/**
 * Extracts strictly verified facts from database rows so the AI Assistant
 * never fabricates completed tasks or invents nonexistent user activity.
 */
export function buildGroundedWorkspaceFacts(params: {
  todayIso: string;
  weekStartIso: string;
  goals: Array<
    Pick<
      Goal,
      | "id"
      | "title"
      | "status"
      | "priority"
      | "progress"
      | "target_date"
      | "is_archived"
      | "updated_at"
    >
  >;
  milestones: Array<
    Pick<Milestone, "id" | "goal_id" | "title" | "status" | "quarter">
  >;
  tasks: Array<
    Pick<
      Task,
      | "id"
      | "goal_id"
      | "title"
      | "status"
      | "priority"
      | "is_top_priority"
      | "due_date"
      | "scheduled_date"
      | "completed_at"
    >
  >;
  habits: Array<
    Pick<
      Habit,
      | "id"
      | "frequency_type"
      | "days_of_week"
      | "start_date"
      | "is_paused"
      | "is_archived"
    >
  >;
  habitLogs: Array<Pick<HabitLog, "habit_id" | "log_date" | "completed">>;
  focusSessions: Array<
    Pick<
      FocusSession,
      "goal_id" | "mode" | "actual_minutes" | "status" | "started_at"
    >
  >;
}): GroundedWorkspaceFacts {
  const {
    todayIso,
    weekStartIso,
    goals,
    milestones,
    tasks,
    habits,
    habitLogs,
    focusSessions,
  } = params;

  const dt = parseIsoDate(todayIso);
  const currentQuarter = (Math.floor(dt.getUTCMonth() / 3) + 1) as
    | 1
    | 2
    | 3
    | 4;

  const activeGoals = goals.filter(
    (g) => !g.is_archived && g.status !== "paused"
  );
  const overallGoalProgressPct =
    activeGoals.length > 0
      ? Math.round(
          activeGoals.reduce((acc, g) => acc + Number(g.progress ?? 0), 0) /
            activeGoals.length
        )
      : 0;

  const goalsNeedingAttention = activeGoals
    .filter(
      (g) =>
        g.status === "needs_attention" ||
        g.status === "at_risk" ||
        (g.target_date !== null &&
          g.target_date < addDaysIso(todayIso, 21) &&
          Number(g.progress ?? 0) < 50)
    )
    .map((g) => ({
      id: g.id,
      title: g.title,
      status: g.status,
      progress: Math.round(Number(g.progress ?? 0)),
      targetDate: g.target_date,
    }));

  // Neglected goals: active non-completed goals with 0 completed tasks and 0 focus sessions in last 14 days
  const fourteenDaysAgo = addDaysIso(todayIso, -14);
  const recentGoalActivityIds = new Set<string>();

  for (const t of tasks) {
    if (
      t.goal_id &&
      t.status === "completed" &&
      t.completed_at &&
      t.completed_at.slice(0, 10) >= fourteenDaysAgo
    ) {
      recentGoalActivityIds.add(t.goal_id);
    }
  }
  for (const f of focusSessions) {
    if (
      f.goal_id &&
      f.status === "completed" &&
      f.started_at.slice(0, 10) >= fourteenDaysAgo
    ) {
      recentGoalActivityIds.add(f.goal_id);
    }
  }

  const neglectedGoals = activeGoals
    .filter(
      (g) => g.status !== "completed" && !recentGoalActivityIds.has(g.id)
    )
    .map((g) => ({
      id: g.id,
      title: g.title,
      progress: Math.round(Number(g.progress ?? 0)),
      reason: "No completed tasks or focus sessions recorded in the past 14 days.",
    }));

  const weekly = computeWeeklyReviewSummary({
    weekStartIso,
    tasks,
    goals,
    habits,
    habitLogs,
    focusSessions,
  });

  const weekEndIso = addDaysIso(weekStartIso, 6);
  const completedWeekTitles = tasks
    .filter((t) => {
      if (t.status !== "completed") return false;
      const d = t.completed_at?.slice(0, 10) ?? t.scheduled_date;
      return Boolean(d && d >= weekStartIso && d <= weekEndIso);
    })
    .map((t) => t.title)
    .slice(0, 12);

  const quarterMilestones = milestones.filter(
    (m) => m.status !== "paused" && (m.quarter ?? 1) === currentQuarter
  );
  const quarterMilestonesCompleted = quarterMilestones.filter(
    (m) => m.status === "completed"
  ).length;

  const prioOrder: Record<string, number> = {
    critical: 4,
    high: 3,
    medium: 2,
    low: 1,
  };

  const tomorrowIso = addDaysIso(todayIso, 1);
  const tomorrowCandidates = tasks
    .filter(
      (t) =>
        t.status !== "completed" &&
        t.status !== "cancelled" &&
        (!t.scheduled_date ||
          t.scheduled_date <= tomorrowIso ||
          (t.due_date && t.due_date <= addDaysIso(todayIso, 3)))
    )
    .sort(
      (a, b) => (prioOrder[b.priority] ?? 0) - (prioOrder[a.priority] ?? 0)
    )
    .slice(0, 5)
    .map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      dueDate: t.due_date,
    }));

  return {
    todayIso,
    weekStartIso,
    currentQuarter,
    activeGoalsCount: activeGoals.length,
    overallGoalProgressPct,
    goalsNeedingAttention,
    neglectedGoals,
    thisWeekAccomplishments: {
      completedTasksCount: weekly.completedTasksCount,
      completedTaskTitles: completedWeekTitles,
      focusMinutes: weekly.focusMinutes,
      habitConsistencyPct: weekly.habitConsistencyPct,
    },
    quarterProgress: {
      quarter: currentQuarter,
      quarterMilestonesCompleted,
      quarterMilestonesTotal: quarterMilestones.length,
      overallGoalProgressPct,
    },
    tomorrowCandidates,
  };
}

/**
 * Deterministic grounded fallback responder when no AI_API_KEY is configured,
 * ensuring the assistant degrades gracefully while never fabricating user data.
 */
export function buildDeterministicGroundedReply(
  query: string,
  facts: GroundedWorkspaceFacts
): {
  verifiedFactsSection: string;
  recommendationsSection: string;
  proposedAction: AssistantProposedAction | null;
} {
  const q = query.toLowerCase();
  const tomorrowIso = addDaysIso(facts.todayIso, 1);

  if (q.includes("break down") || q.includes("breakdown") || q.startsWith("goal:")) {
    const rawTopic = query
      .replace(/^(goal|break down|breakdown)\s*:?\s*/i, "")
      .trim();
    const cleanTopic = rawTopic.length >= 3 ? rawTopic : "2027 Core Ambition";

    return {
      verifiedFactsSection: `You currently have ${facts.activeGoalsCount} active goal(s) at ${facts.overallGoalProgressPct}% overall progress.`,
      recommendationsSection: `Recommendation: Structure "${cleanTopic}" as a milestone-based annual goal with four quarterly checkpoints so progress is calculated objectively without overloading any single month. Review and confirm the proposal below if you would like to add it to your workspace.`,
      proposedAction: {
        kind: "goal_breakdown",
        summary: `Create annual goal "${cleanTopic}" with Q1–Q4 milestones`,
        goalDraft: {
          title: cleanTopic,
          motivation: "Structured via 2027 OS Goal Breakdown",
          priority: "high",
          targetDate: "2027-12-31",
          milestones: [
            { title: `Q1 Foundation & scope for ${cleanTopic}`, quarter: 1 },
            { title: `Q2 Core execution checkpoint for ${cleanTopic}`, quarter: 2 },
            { title: `Q3 Validation & iteration for ${cleanTopic}`, quarter: 3 },
            { title: `Q4 Final completion & review for ${cleanTopic}`, quarter: 4 },
          ],
        },
      },
    };
  }

  if (q.includes("neglect") || q.includes("attention") || q.includes("at risk")) {
    const attentionLines =
      facts.goalsNeedingAttention.length > 0
        ? facts.goalsNeedingAttention
            .map((g) => `• ${g.title} (${g.progress}%, status: ${g.status})`)
            .join("\n")
        : "None of your goals are currently flagged as at-risk or needing urgent deadline attention.";

    const neglectedLines =
      facts.neglectedGoals.length > 0
        ? facts.neglectedGoals
            .map((g) => `• ${g.title} (${g.progress}%) — ${g.reason}`)
            .join("\n")
        : "Every active goal has recorded activity within the past 14 days (or no active goals exist yet).";

    const topNeglected = facts.neglectedGoals[0];

    return {
      verifiedFactsSection: `Goals flagged for attention:\n${attentionLines}\n\nGoals without recorded activity in the past 14 days:\n${neglectedLines}`,
      recommendationsSection: topNeglected
        ? `Recommendation: Schedule one 30-minute next-step task tomorrow for "${topNeglected.title}" to restore momentum without overloading your day.`
        : "Recommendation: Keep your focus narrow on your current weekly priorities.",
      proposedAction: topNeglected
        ? {
            kind: "create_tasks",
            summary: `Schedule a momentum task tomorrow for "${topNeglected.title}"`,
            taskDrafts: [
              {
                title: `Next concrete step for ${topNeglected.title}`,
                priority: "high",
                scheduledDate: tomorrowIso,
                goalId: topNeglected.id,
              },
            ],
          }
        : null,
    };
  }

  if (q.includes("accomplish") || q.includes("this week") || q.includes("summary")) {
    const list =
      facts.thisWeekAccomplishments.completedTaskTitles.length > 0
        ? facts.thisWeekAccomplishments.completedTaskTitles
            .map((t) => `• ${t}`)
            .join("\n")
        : "No completed tasks are recorded in the database for the current week yet.";

    return {
      verifiedFactsSection: `Week starting ${facts.weekStartIso}:\n• Completed tasks: ${facts.thisWeekAccomplishments.completedTasksCount}\n• Recorded focus time: ${facts.thisWeekAccomplishments.focusMinutes} minutes\n• Habit consistency: ${facts.thisWeekAccomplishments.habitConsistencyPct}%\n\nVerified completed task records:\n${list}`,
      recommendationsSection:
        "Recommendation: Capture your main lesson from this week in the Weekly Review module so adjustments carry into next week.",
      proposedAction: null,
    };
  }

  if (q.includes("tomorrow") || q.includes("prioriti")) {
    const candidates =
      facts.tomorrowCandidates.length > 0
        ? facts.tomorrowCandidates
            .map(
              (t) =>
                `• ${t.title} (${t.priority}${
                  t.dueDate ? `, due ${t.dueDate}` : ""
                })`
            )
            .join("\n")
        : "You have no open uncompleted tasks queued in the database right now.";

    return {
      verifiedFactsSection: `Open high-priority / upcoming task records:\n${candidates}`,
      recommendationsSection:
        "Recommendation: Select at most 3 top priorities for tomorrow and block dedicated morning focus time for the highest-priority item.",
      proposedAction: null,
    };
  }

  if (q.includes("quarter")) {
    return {
      verifiedFactsSection: `Q${facts.quarterProgress.quarter} verified database records:\n• Q${facts.quarterProgress.quarter} milestones completed: ${facts.quarterProgress.quarterMilestonesCompleted} of ${facts.quarterProgress.quarterMilestonesTotal}\n• Overall active annual goal progress: ${facts.quarterProgress.overallGoalProgressPct}% across ${facts.activeGoalsCount} active goal(s).`,
      recommendationsSection:
        "Recommendation: Review any incomplete current-quarter milestones in Goals & Roadmaps and attach specific weekly tasks to each.",
      proposedAction: null,
    };
  }

  return {
    verifiedFactsSection: `Workspace snapshot (${facts.todayIso}):\n• Active goals: ${facts.activeGoalsCount} (${facts.overallGoalProgressPct}% avg progress)\n• Goals needing attention: ${facts.goalsNeedingAttention.length}\n• Neglected goals (14d): ${facts.neglectedGoals.length}\n• Tasks completed this week: ${facts.thisWeekAccomplishments.completedTasksCount}\n• Focus time this week: ${facts.thisWeekAccomplishments.focusMinutes}m\n• Weekly habit consistency: ${facts.thisWeekAccomplishments.habitConsistencyPct}%`,
    recommendationsSection:
      'Recommendation: Ask me to break down a broad ambition (e.g., "Break down: Complete Cloud Architecture Certification"), check neglected goals, review this week\'s accomplishments, or suggest tomorrow\'s priorities.',
    proposedAction: null,
  };
}
