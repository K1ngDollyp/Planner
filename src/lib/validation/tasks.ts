import { z } from "zod";

export const upsertTaskSchema = z.object({
  id: z.string().uuid().optional(),
  goalId: z.string().uuid().nullable().optional(),
  projectId: z.string().uuid().nullable().optional(),
  milestoneId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1, "Task title is required").max(200),
  description: z.string().trim().max(2000).optional(),
  priority: z.enum(["critical", "high", "medium", "low"]),
  status: z.enum(["backlog", "todo", "in_progress", "completed", "cancelled"]),
  dueDate: z.string().nullable().optional(),
  scheduledDate: z.string().nullable().optional(),
  scheduledStartTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .nullable()
    .optional(),
  scheduledEndTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .nullable()
    .optional(),
  estimatedMinutes: z.number().int().nonnegative().nullable().optional(),
  actualMinutes: z.number().int().nonnegative().nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
  notes: z.string().trim().max(3000).optional(),
  recurrenceRule: z
    .enum(["daily", "weekdays", "weekly", "monthly"])
    .nullable()
    .optional(),
  isTopPriority: z.boolean().default(false),
});

export const bulkTasksActionSchema = z.object({
  taskIds: z.array(z.string().uuid()).min(1).max(100),
  operation: z.enum(["complete", "status", "reschedule", "delete"]),
  status: z
    .enum(["backlog", "todo", "in_progress", "completed", "cancelled"])
    .optional(),
  scheduledDate: z.string().nullable().optional(),
});

export const saveDailyPlanNoteSchema = z.object({
  planDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().trim().max(4000).optional(),
  accomplished: z.string().trim().max(2000).optional(),
  improve: z.string().trim().max(2000).optional(),
  tomorrow: z.string().trim().max(2000).optional(),
});

export type UpsertTaskInput = z.infer<typeof upsertTaskSchema>;
export type BulkTasksActionInput = z.infer<typeof bulkTasksActionSchema>;
export type SaveDailyPlanNoteInput = z.infer<typeof saveDailyPlanNoteSchema>;
