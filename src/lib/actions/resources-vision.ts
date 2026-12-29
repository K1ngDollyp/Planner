"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const safeHttpUrlSchema = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "URL must start with http:// or https://" }
  );

const upsertResourceSchema = z.object({
  id: z.string().uuid().optional(),
  goalId: z.string().uuid().nullable().optional(),
  projectId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2, "Title is required").max(180),
  description: z.string().trim().max(2000).optional(),
  url: safeHttpUrlSchema.optional(),
  resourceType: z.enum([
    "article",
    "book",
    "course",
    "video",
    "documentation",
    "website",
    "note",
  ]),
  tags: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
  status: z.enum(["saved", "in_progress", "completed"]).default("saved"),
  progressCurrent: z.number().int().min(0).default(0),
  progressTotal: z.number().int().min(0).nullable().optional(),
  unit: z.string().trim().max(32).nullable().optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  keyTakeaways: z.string().trim().max(4000).nullable().optional(),
});

const upsertVisionItemSchema = z.object({
  id: z.string().uuid().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2, "Title is required").max(160),
  statement: z.string().trim().max(2000).optional(),
  imagePath: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .optional(),
  itemType: z.enum(["image", "statement", "milestone", "note"]),
});

async function requireAuthClient() {
  if (!getSupabaseConfig().isConfigured) {
    return { error: "Supabase is not configured. Add keys in .env.local." as const };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Please sign in first." as const };
  }
  return { supabase, user };
}

export async function upsertResourceAction(
  rawInput: z.infer<typeof upsertResourceSchema>
): Promise<{ ok: boolean; error?: string }> {
  const parsed = upsertResourceSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid resource",
    };
  }

  const ctx = await requireAuthClient();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const input = parsed.data;
  const payload = {
    user_id: ctx.user.id,
    goal_id: input.goalId || null,
    project_id: input.projectId || null,
    title: input.title,
    description: input.description || null,
    url: input.url || null,
    resource_type: input.resourceType,
    tags: input.tags,
    status: input.status,
    progress_current: input.progressCurrent ?? 0,
    progress_total: input.progressTotal ?? null,
    unit: input.unit || null,
    rating: input.rating ?? null,
    key_takeaways: input.keyTakeaways || null,
  };

  if (input.id) {
    const { error } = await ctx.supabase
      .from("resources")
      .update(payload)
      .eq("id", input.id)
      .eq("user_id", ctx.user.id);
    if (error) return { ok: false, error: "Unable to update resource." };
  } else {
    const { error } = await ctx.supabase.from("resources").insert(payload);
    if (error) return { ok: false, error: "Unable to save resource." };
  }

  revalidatePath("/resources");
  revalidatePath("/projects");
  return { ok: true };
}

export async function updateResourceStatusAction(
  resourceId: string,
  status: "saved" | "in_progress" | "completed"
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthClient();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase
    .from("resources")
    .update({ status })
    .eq("id", resourceId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to update resource status." };
  revalidatePath("/resources");
  return { ok: true };
}

export async function deleteResourceAction(
  resourceId: string
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthClient();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase
    .from("resources")
    .delete()
    .eq("id", resourceId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to delete resource." };
  revalidatePath("/resources");
  revalidatePath("/projects");
  return { ok: true };
}

export async function upsertVisionItemAction(
  rawInput: z.infer<typeof upsertVisionItemSchema>
): Promise<{ ok: boolean; error?: string }> {
  const parsed = upsertVisionItemSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid vision board item",
    };
  }

  const ctx = await requireAuthClient();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const input = parsed.data;

  // Enforce strict user folder prefix on imagePath to prevent cross-tenant path references
  if (input.imagePath && !input.imagePath.startsWith(`${ctx.user.id}/`)) {
    return { ok: false, error: "Invalid image storage path." };
  }

  const payload = {
    user_id: ctx.user.id,
    category_id: input.categoryId || null,
    title: input.title,
    statement: input.statement || null,
    image_path: input.imagePath || null,
    item_type: input.itemType,
  };

  if (input.id) {
    const { error } = await ctx.supabase
      .from("vision_board_items")
      .update(payload)
      .eq("id", input.id)
      .eq("user_id", ctx.user.id);
    if (error) return { ok: false, error: "Unable to update aspiration." };
  } else {
    const { count } = await ctx.supabase
      .from("vision_board_items")
      .select("id", { count: "exact", head: true })
      .eq("user_id", ctx.user.id);

    const { error } = await ctx.supabase
      .from("vision_board_items")
      .insert({ ...payload, sort_order: count ?? 0 });
    if (error) return { ok: false, error: "Unable to add aspiration." };
  }

  revalidatePath("/vision");
  return { ok: true };
}

export async function deleteVisionItemAction(
  itemId: string
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireAuthClient();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { data: existing } = await ctx.supabase
    .from("vision_board_items")
    .select("id, image_path")
    .eq("id", itemId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!existing) return { ok: false, error: "Item not found." };

  if (existing.image_path && existing.image_path.startsWith(`${ctx.user.id}/`)) {
    await ctx.supabase.storage
      .from("vision-board")
      .remove([existing.image_path]);
  }

  const { error } = await ctx.supabase
    .from("vision_board_items")
    .delete()
    .eq("id", itemId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to delete aspiration." };
  revalidatePath("/vision");
  return { ok: true };
}
