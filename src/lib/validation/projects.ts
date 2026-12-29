import { z } from "zod";

export const upsertProjectSchema = z.object({
  id: z.string().uuid().optional(),
  goalId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2, "Project name is required").max(160),
  description: z.string().trim().max(2000).optional(),
  priority: z.enum(["critical", "high", "medium", "low"]),
  status: z.enum(["planning", "active", "on_hold", "completed", "archived"]),
  startDate: z.string().nullable().optional(),
  deadline: z.string().nullable().optional(),
  notes: z.string().trim().max(4000).optional(),
});

export const addProjectResourceSchema = z.object({
  projectId: z.string().uuid(),
  goalId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2, "Resource title is required").max(160),
  url: z.string().trim().url("Enter a valid URL").or(z.literal("")).optional(),
  resourceType: z
    .enum([
      "article",
      "book",
      "course",
      "video",
      "documentation",
      "website",
      "note",
    ])
    .default("documentation"),
});

export type UpsertProjectInput = z.infer<typeof upsertProjectSchema>;
export type AddProjectResourceInput = z.infer<typeof addProjectResourceSchema>;
