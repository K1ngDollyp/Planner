import { z } from "zod";

export const onboardingCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(60),
  description: z.string().trim().max(200).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#a99aff"),
});

export const onboardingGoalDraftSchema = z.object({
  title: z.string().trim().min(2, "Goal title is required").max(160),
  categoryName: z.string().trim().max(60).optional(),
  motivation: z.string().trim().max(400).optional(),
  goalType: z.enum(["binary", "numeric", "percentage", "milestone"]).default("milestone"),
  priority: z.enum(["critical", "high", "medium", "low"]).default("high"),
  targetDate: z.string().optional(),
  targetValue: z.number().positive().optional(),
  unit: z.string().trim().max(30).optional(),
});

export const onboardingMilestoneDraftSchema = z.object({
  goalIndex: z.number().int().min(0),
  title: z.string().trim().min(2, "Milestone name is required").max(160),
  quarter: z.number().int().min(1).max(4).default(1),
  targetDate: z.string().optional(),
});

export const completeOnboardingSchema = z.object({
  fullName: z.string().trim().max(100).optional(),
  timezone: z.string().trim().min(1).max(80).default("Africa/Lagos"),
  currency: z.string().trim().min(3).max(5).default("NGN"),
  secondaryCurrency: z.string().trim().max(5).nullable().optional(),
  visionStatement: z.string().trim().max(2000).optional(),
  categories: z.array(onboardingCategorySchema).max(12).default([]),
  topPriorities: z.array(z.string().trim().max(180)).max(3).default([]),
  goals: z.array(onboardingGoalDraftSchema).max(10).default([]),
  milestones: z.array(onboardingMilestoneDraftSchema).max(25).default([]),
  workStartTime: z.string().regex(/^\d{2}:\d{2}$/).default("08:00"),
  workEndTime: z.string().regex(/^\d{2}:\d{2}$/).default("17:00"),
  weekStart: z.number().int().min(0).max(6).default(1),
  notificationsEnabled: z.boolean().default(true),
  deadlineReminders: z.boolean().default(true),
  habitReminders: z.boolean().default(true),
  reviewReminders: z.boolean().default(true),
  markCompleted: z.boolean().default(true),
  currentStep: z.number().int().min(1).max(8).default(8),
});

export const updateSettingsSchema = z.object({
  fullName: z.string().trim().max(100),
  timezone: z.string().trim().min(1).max(80),
  currency: z.string().trim().min(3).max(5),
  secondaryCurrency: z.string().trim().max(5).nullable().optional(),
  weekStart: z.number().int().min(0).max(6),
  workStartTime: z.string().regex(/^\d{2}:\d{2}$/),
  workEndTime: z.string().regex(/^\d{2}:\d{2}$/),
  theme: z.enum(["dark", "light", "system"]),
  notificationsEnabled: z.boolean(),
  deadlineReminders: z.boolean(),
  habitReminders: z.boolean(),
  reviewReminders: z.boolean(),
  streakDisplayEnabled: z.boolean(),
});

export type CompleteOnboardingInput = z.infer<typeof completeOnboardingSchema>;
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
