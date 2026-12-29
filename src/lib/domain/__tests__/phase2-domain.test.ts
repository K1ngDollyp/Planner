import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  calculateGoalProgress,
  evaluateGoalStatus,
  summarizeGoalsProgress,
} from "../progress.ts";
import {
  addDaysIso,
  computeNextRecurrenceDate,
  getMonthCalendarDates,
  getWeekDates,
  getWeekStartIso,
} from "../dates.ts";
import {
  calculateHabitConsistency,
  isHabitScheduledOnDate,
} from "../habits.ts";

describe("Phase 2 Domain: Goal Progress & Status", () => {
  it("calculates numeric goal progress and clamps between 0 and 100", () => {
    assert.equal(
      calculateGoalProgress({
        goalType: "numeric",
        status: "in_progress",
        currentValue: 6,
        targetValue: 24,
      }),
      25
    );
    assert.equal(
      calculateGoalProgress({
        goalType: "numeric",
        status: "in_progress",
        currentValue: 30,
        targetValue: 24,
      }),
      100
    );
  });

  it("calculates milestone-based goal progress without double-counting standalone tasks", () => {
    const progress = calculateGoalProgress({
      goalType: "milestone",
      status: "in_progress",
      milestones: [
        { id: "m1", status: "completed" },
        { id: "m2", status: "in_progress" },
        { id: "m3", status: "paused" }, // paused milestone excluded from denominator
      ],
      tasks: [
        { id: "t1", status: "completed", milestone_id: "m1" },
        { id: "t2", status: "completed", milestone_id: "m2" },
        { id: "t3", status: "todo", milestone_id: "m2" },
        { id: "t4", status: "completed", milestone_id: null }, // standalone task not double-counted when milestones exist
      ],
    });
    // m1 = 1.0, m2 = 0.5 (1 of 2 tasks done), active milestones = 2 -> (1.5 / 2) * 100 = 75%
    assert.equal(progress, 75);
  });

  it("evaluates goal status accurately across completed, paused, and overdue deadlines", () => {
    assert.equal(
      evaluateGoalStatus({
        currentStatus: "paused",
        progress: 40,
        targetDate: "2027-03-01",
        todayIso: "2027-06-01",
      }),
      "paused"
    );

    assert.equal(
      evaluateGoalStatus({
        currentStatus: "in_progress",
        progress: 100,
        targetDate: "2027-12-31",
        todayIso: "2027-06-01",
      }),
      "completed"
    );

    assert.equal(
      evaluateGoalStatus({
        currentStatus: "in_progress",
        progress: 45,
        targetDate: "2027-05-01",
        todayIso: "2027-06-01",
      }),
      "at_risk"
    );
  });

  it("excludes archived and paused goals appropriately in summary", () => {
    const summary = summarizeGoalsProgress([
      { status: "completed", progress: 100, is_archived: false },
      { status: "on_track", progress: 50, is_archived: false },
      { status: "paused", progress: 10, is_archived: false },
      { status: "in_progress", progress: 0, is_archived: true },
    ]);
    assert.equal(summary.total, 3);
    assert.equal(summary.overallProgress, 75);
    assert.equal(summary.completed, 1);
    assert.equal(summary.paused, 1);
  });
});

describe("Phase 2 Domain: Dates & Recurrence", () => {
  it("computes week start and 7-day boundaries for Monday start", () => {
    // 2027-01-07 is a Thursday
    assert.equal(getWeekStartIso("2027-01-07", 1), "2027-01-04");
    const week = getWeekDates("2027-01-07", 1);
    assert.equal(week.length, 7);
    assert.equal(week[0], "2027-01-04");
    assert.equal(week[6], "2027-01-10");
  });

  it("skips weekend days for weekday recurring tasks", () => {
    // 2027-01-08 is Friday -> next weekday is Monday 2027-01-11
    assert.equal(computeNextRecurrenceDate("2027-01-08", "weekdays"), "2027-01-11");
    assert.equal(computeNextRecurrenceDate("2027-01-08", "daily"), "2027-01-09");
    assert.equal(computeNextRecurrenceDate("2027-01-08", "weekly"), "2027-01-15");
  });

  it("builds a 42-cell monthly calendar grid", () => {
    const grid = getMonthCalendarDates(2027, 1, 1);
    assert.equal(grid.length, 42);
    assert.equal(grid.filter((c) => c.inCurrentMonth).length, 31);
  });
});

describe("Phase 2 Domain: Habit Recurrence & Consistency", () => {
  it("checks scheduled habit dates and excludes paused/archived habits", () => {
    const weekdayHabit = {
      frequency_type: "weekdays" as const,
      days_of_week: [1, 3, 5], // Mon, Wed, Fri
      start_date: "2027-01-01",
      is_paused: false,
      is_archived: false,
    };
    // 2027-01-04 is Monday (scheduled), 2027-01-05 is Tuesday (not scheduled)
    assert.equal(isHabitScheduledOnDate(weekdayHabit, "2027-01-04"), true);
    assert.equal(isHabitScheduledOnDate(weekdayHabit, "2027-01-05"), false);
    assert.equal(
      isHabitScheduledOnDate({ ...weekdayHabit, is_paused: true }, "2027-01-04"),
      false
    );
  });

  it("calculates 30-day rolling consistency rate and trend delta", () => {
    const today = "2027-03-02";
    const logs = Array.from({ length: 15 }, (_, idx) => ({
      log_date: addDaysIso(today, -idx),
      completed: true,
    }));

    const stats = calculateHabitConsistency({
      habit: {
        id: "h1",
        frequency_type: "daily",
        target_frequency: 7,
        days_of_week: [],
        start_date: "2027-01-01",
        is_paused: false,
        is_archived: false,
      },
      logs,
      todayIso: today,
      weekStart: 1,
    });

    assert.equal(stats.consistencyRate30d, 50); // 15 of 30 days
    assert.equal(stats.consistencyRatePrev30d, 0);
    assert.equal(stats.trendDelta, 50);
    assert.equal(stats.currentStreak, 15);
  });
});
