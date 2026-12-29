import { z } from "zod";

export const upsertHabitSchema = z.object({
  id: z.string().uuid().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  goalId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2, "Habit name is required").max(140),
  description: z.string().trim().max(1000).optional(),
  frequencyType: z.enum(["daily", "weekdays", "weekly", "custom"]),
  targetFrequency: z.number().int().min(1).max(7).default(1),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).max(7).default([]),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reminderTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .nullable()
    .optional(),
});

export const toggleHabitLogSchema = z.object({
  habitId: z.string().uuid(),
  logDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  completed: z.boolean(),
  note: z.string().trim().max(300).optional(),
});

export type UpsertHabitInput = z.infer<typeof upsertHabitSchema>;
export type ToggleHabitLogInput = z.infer<typeof toggleHabitLogSchema>;
