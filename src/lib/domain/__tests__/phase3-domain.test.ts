import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { summarizeFocusSessions } from "../focus.ts";
import {
  computeMonthlyReviewSummary,
  computeWeeklyReviewSummary,
} from "../reviews.ts";
import { buildDueReminders } from "../notifications.ts";

describe("Phase 3 Domain: Focus Session Analytics", () => {
  it("aggregates daily, weekly, monthly, and per-goal work minutes while excluding breaks", () => {
    const summary = summarizeFocusSessions({
      todayIso: "2027-04-08", // Thursday of week starting 2027-04-05
      weekStart: 1,
      sessions: [
        {
          goal_id: "g1",
          mode: "pomodoro",
          actual_minutes: 25,
          status: "completed",
          started_at: "2027-04-08T09:00:00Z",
        },
        {
          goal_id: "g1",
          mode: "short_break",
          actual_minutes: 5,
          status: "completed",
          started_at: "2027-04-08T09:30:00Z",
        },
        {
          goal_id: "g2",
          mode: "custom",
          actual_minutes: 50,
          status: "completed",
          started_at: "2027-04-06T14:00:00Z",
        },
        {
          goal_id: "g1",
          mode: "pomodoro",
          actual_minutes: 25,
          status: "completed",
          started_at: "2027-04-02T10:00:00Z", // Earlier in April (previous week)
        },
      ],
    });

    assert.equal(summary.dailyMinutes, 25);
    assert.equal(summary.weeklyMinutes, 75);
    assert.equal(summary.monthlyMinutes, 100);
    assert.equal(summary.completedSessionsCount, 3);
    assert.equal(summary.byGoal[0]?.goalId, "g1");
    assert.equal(summary.byGoal[0]?.minutes, 50);
  });
});

describe("Phase 3 Domain: Weekly & Monthly Review Engine", () => {
  it("computes weekly review metrics accurately from verified tasks, habits, and focus blocks", () => {
    const summary = computeWeeklyReviewSummary({
      weekStartIso: "2027-05-03",
      tasks: [
        {
          title: "Ship API spec",
          status: "completed",
          priority: "critical",
          is_top_priority: true,
          scheduled_date: "2027-05-04",
          completed_at: "2027-05-04T16:00:00Z",
        },
        {
          title: "Draft slide deck",
          status: "todo",
          priority: "high",
          is_top_priority: false,
          scheduled_date: "2027-05-05",
          completed_at: null,
        },
      ],
      goals: [{ status: "on_track", progress: 60, is_archived: false }],
      habits: [
        {
          id: "h1",
          frequency_type: "daily",
          days_of_week: [],
          start_date: "2027-01-01",
          is_paused: false,
          is_archived: false,
        },
      ],
      habitLogs: [
        { habit_id: "h1", log_date: "2027-05-03", completed: true },
        { habit_id: "h1", log_date: "2027-05-04", completed: true },
        { habit_id: "h1", log_date: "2027-05-05", completed: true },
        { habit_id: "h1", log_date: "2027-05-06", completed: true },
        { habit_id: "h1", log_date: "2027-05-07", completed: true },
        { habit_id: "h1", log_date: "2027-05-08", completed: true },
        { habit_id: "h1", log_date: "2027-05-09", completed: true },
      ],
      focusSessions: [
        {
          mode: "pomodoro",
          actual_minutes: 25,
          status: "completed",
          started_at: "2027-05-04T08:00:00Z",
        },
      ],
    });

    assert.equal(summary.completedTasksCount, 1);
    assert.equal(summary.uncompletedTasksCount, 1);
    assert.deepEqual(summary.completedPriorityTitles, ["Ship API spec"]);
    assert.deepEqual(summary.uncompletedPriorityTitles, ["Draft slide deck"]);
    assert.equal(summary.habitConsistencyPct, 100);
    assert.equal(summary.focusMinutes, 25);
  });

  it("computes monthly review milestone and task summaries", () => {
    const monthly = computeMonthlyReviewSummary({
      year: 2027,
      month: 5,
      tasks: [
        {
          status: "completed",
          scheduled_date: "2027-05-10",
          completed_at: "2027-05-10T11:00:00Z",
        },
      ],
      goals: [{ status: "on_track", progress: 40, is_archived: false }],
      milestones: [
        {
          status: "completed",
          completed_at: "2027-05-20T12:00:00Z",
          target_date: "2027-05-31",
        },
      ],
      habits: [],
      habitLogs: [],
      focusSessions: [],
    });

    assert.equal(monthly.completedTasksCount, 1);
    assert.equal(monthly.milestonesCompletedCount, 1);
    assert.equal(monthly.overallGoalProgress, 40);
  });
});

describe("Phase 3 Domain: Rate-Limited Reminder Generator", () => {
  it("consolidates overdue tasks, respects dedupe keys, and honors disabled preferences", () => {
    const candidates = buildDueReminders({
      todayIso: "2027-05-30", // Sunday & end of month
      weekStartIso: "2027-05-24",
      preferences: {
        notifications_enabled: true,
        deadline_reminders: true,
        habit_reminders: true,
        review_reminders: true,
      },
      tasks: [
        { id: "t1", title: "Overdue 1", status: "todo", due_date: "2027-05-28" },
        { id: "t2", title: "Overdue 2", status: "todo", due_date: "2027-05-29" },
      ],
      milestones: [],
      habits: [],
      completedHabitIdsToday: new Set(),
      hasWeeklyReviewForCurrentWeek: false,
      hasMonthlyReviewForCurrentMonth: false,
      existingDedupeKeys: new Set(["weekly_review:2027-05-24"]),
    });

    // Overdue tasks consolidated into 1 digest + monthly review open (weekly review already in existingDedupeKeys)
    assert.equal(
      candidates.filter((c) => c.notificationType === "overdue_tasks").length,
      1
    );
    assert.equal(
      candidates.filter((c) => c.notificationType === "weekly_review").length,
      0
    );
    assert.equal(
      candidates.filter((c) => c.notificationType === "monthly_review").length,
      1
    );

    const disabled = buildDueReminders({
      todayIso: "2027-05-30",
      weekStartIso: "2027-05-24",
      preferences: {
        notifications_enabled: false,
        deadline_reminders: true,
        habit_reminders: true,
        review_reminders: true,
      },
      tasks: [{ id: "t1", title: "Overdue 1", status: "todo", due_date: "2027-05-28" }],
      milestones: [],
      habits: [],
      completedHabitIdsToday: new Set(),
      hasWeeklyReviewForCurrentWeek: false,
      hasMonthlyReviewForCurrentMonth: false,
      existingDedupeKeys: new Set(),
    });
    assert.equal(disabled.length, 0);
  });
});
