import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildAnalyticsSnapshot } from "../analytics.ts";
import {
  buildDeterministicGroundedReply,
  buildGroundedWorkspaceFacts,
} from "../assistant-context.ts";

describe("Phase 4 Domain: Performance Analytics Aggregator", () => {
  it("distinguishes planned vs completed tasks and aggregates category & annual metrics", () => {
    const snap = buildAnalyticsSnapshot({
      rangeStartIso: "2027-06-01",
      rangeEndIso: "2027-06-07",
      categories: [{ id: "cat-1", name: "Career" }],
      goals: [
        {
          id: "g1",
          category_id: "cat-1",
          title: "Principal Engineer Promotion",
          status: "on_track",
          priority: "critical",
          progress: 60,
          start_date: "2027-01-01",
          target_date: "2027-12-31",
          is_archived: false,
        },
        {
          id: "g2",
          category_id: "cat-1",
          title: "Ship Open Source SDK",
          status: "completed",
          priority: "high",
          progress: 100,
          start_date: "2027-01-01",
          target_date: "2027-05-30",
          is_archived: false,
        },
      ],
      milestones: [
        { id: "m1", status: "completed" },
        { id: "m2", status: "in_progress" },
      ],
      projects: [{ id: "p1", status: "active" }],
      tasks: [
        {
          id: "t1",
          project_id: "p1",
          priority: "critical",
          status: "completed",
          scheduled_date: "2027-06-02",
          completed_at: "2027-06-02T15:00:00Z",
          rescheduled_count: 0,
        },
        {
          id: "t2",
          project_id: "p1",
          priority: "high",
          status: "todo",
          scheduled_date: "2027-06-04",
          completed_at: null,
          rescheduled_count: 2,
        },
      ],
      habits: [],
      habitLogs: [],
      focusSessions: [
        {
          mode: "pomodoro",
          actual_minutes: 25,
          status: "completed",
          started_at: "2027-06-02T09:00:00Z",
        },
      ],
    });

    assert.equal(snap.annual.goalsCreated, 2);
    assert.equal(snap.annual.goalsCompleted, 1);
    assert.equal(snap.annual.milestoneCompletionPct, 50);
    assert.equal(snap.rangeSummary.tasksPlanned, 2);
    assert.equal(snap.rangeSummary.tasksCompleted, 1);
    assert.equal(snap.rangeSummary.tasksPostponed, 1);
    assert.equal(snap.rangeSummary.focusMinutes, 25);
    assert.equal(snap.categoryPerformanceSeries[0]?.avgProgress, 80);
  });
});

describe("Phase 4 Domain: Grounded AI Context & Safety", () => {
  it("identifies neglected goals from real records and requires confirmation on goal breakdown", () => {
    const facts = buildGroundedWorkspaceFacts({
      todayIso: "2027-06-15",
      weekStartIso: "2027-06-14",
      goals: [
        {
          id: "g-neglected",
          title: "Read 24 Technical Books",
          status: "in_progress",
          priority: "medium",
          progress: 15,
          target_date: "2027-12-31",
          is_archived: false,
          updated_at: "2027-04-01T00:00:00Z",
        },
      ],
      milestones: [],
      tasks: [],
      habits: [],
      habitLogs: [],
      focusSessions: [],
    });

    assert.equal(facts.neglectedGoals.length, 1);
    assert.equal(facts.neglectedGoals[0]?.title, "Read 24 Technical Books");
    assert.equal(facts.thisWeekAccomplishments.completedTasksCount, 0);

    const breakdown = buildDeterministicGroundedReply(
      "Break down: Launch SaaS MVP",
      facts
    );
    assert.equal(breakdown.proposedAction?.kind, "goal_breakdown");
    assert.equal(breakdown.proposedAction?.goalDraft?.title, "Launch SaaS MVP");
    assert.equal(breakdown.proposedAction?.goalDraft?.milestones.length, 4);
  });
});
