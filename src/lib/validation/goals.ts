import { z } from "zod";

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(60),
  description: z.string().trim().max(200).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#a99aff"),
});

export const upsertGoalSchema = z.object({
  id: z.string().uuid().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(180),
  description: z.string().trim().max(2000).optional(),
  motivation: z.string().trim().max(1000).optional(),
  desiredOutcome: z.string().trim().max(1000).optional(),
  successCriteria: z.string().trim().max(1000).optional(),
  goalType: z.enum(["binary", "numeric", "percentage", "milestone"]),
  priority: z.enum(["critical", "high", "medium", "low"]),
  status: z.enum([
    "not_started",
    "in_progress",
    "on_track",
    "needs_attention",
    "at_risk",
    "completed",
    "paused",
  ]),
  startDate: z.string().nullable().optional(),
  targetDate: z.string().nullable().optional(),
  targetValue: z.number().nonnegative().nullable().optional(),
  currentValue: z.number().nonnegative().nullable().optional(),
  unit: z.string().trim().max(40).nullable().optional(),
  notes: z.string().trim().max(4000).optional(),
});

export const recordGoalMetricSchema = z.object({
  goalId: z.string().uuid(),
  recordedValue: z.number().nonnegative("Recorded value must be 0 or greater"),
  note: z.string().trim().max(500).optional(),
});

export const upsertMilestoneSchema = z.object({
  id: z.string().uuid().optional(),
  goalId: z.string().uuid(),
  title: z.string().trim().min(2, "Milestone name is required").max(180),
  description: z.string().trim().max(1500).optional(),
  periodType: z.enum(["quarter", "month", "custom"]),
  quarter: z.number().int().min(1).max(4).nullable().optional(),
  month: z.number().int().min(1).max(12).nullable().optional(),
  startDate: z.string().nullable().optional(),
  targetDate: z.string().nullable().optional(),
  status: z.enum(["not_started", "in_progress", "completed", "paused"]),
  completionCriteria: z.string().trim().max(1000).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpsertGoalInput = z.infer<typeof upsertGoalSchema>;
export type RecordGoalMetricInput = z.infer<typeof recordGoalMetricSchema>;
export type UpsertMilestoneInput = z.infer<typeof upsertMilestoneSchema>;
