"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  addProjectResourceSchema,
  upsertProjectSchema,
  type AddProjectResourceInput,
  type UpsertProjectInput,
} from "@/lib/validation/projects";
import type { ProjectStatus } from "@/types/database";

async function requireProjectAuth() {
  if (!getSupabaseConfig().isConfigured) {
    return { error: "Supabase is not configured. Add keys in .env.local." as const };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Please sign in to manage projects." as const };
  }
  return { supabase, user };
}

export async function upsertProjectAction(
  rawInput: UpsertProjectInput
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const parsed = upsertProjectSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid project data",
    };
  }

  const ctx = await requireProjectAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const input = parsed.data;
  const payload = {
    user_id: ctx.user.id,
    goal_id: input.goalId || null,
    name: input.name,
    description: input.description || null,
    priority: input.priority,
    status: input.status,
    start_date: input.startDate || null,
    deadline: input.deadline || null,
    notes: input.notes || null,
  };

  if (input.id) {
    const { error } = await ctx.supabase
      .from("projects")
      .update(payload)
      .eq("id", input.id)
      .eq("user_id", ctx.user.id);
    if (error) return { ok: false, error: "Unable to update project." };

    revalidatePath("/projects");
    revalidatePath("/goals");
    revalidatePath("/planner");
    return { ok: true, id: input.id };
  }

  const { data, error } = await ctx.supabase
    .from("projects")
    .insert(payload)
    .select("id")
    .single();

  if (error || !data) return { ok: false, error: "Unable to create project." };

  await ctx.supabase.from("activity_logs").insert({
    user_id: ctx.user.id,
    action: "created_project",
    entity_type: "project",
    entity_id: data.id,
    metadata: { name: input.name },
  });

  revalidatePath("/projects");
  revalidatePath("/goals");
  revalidatePath("/planner");
  return { ok: true, id: data.id };
}

export async function updateProjectStatusAction(
  projectId: string,
  status: ProjectStatus
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireProjectAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase
    .from("projects")
    .update({ status })
    .eq("id", projectId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to update project status." };

  revalidatePath("/projects");
  revalidatePath("/goals");
  return { ok: true };
}

export async function deleteProjectAction(
  projectId: string
): Promise<{ ok: boolean; error?: string }> {
  const ctx = await requireProjectAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase
    .from("projects")
    .delete()
    .eq("id", projectId)
    .eq("user_id", ctx.user.id);

  if (error) return { ok: false, error: "Unable to delete project." };

  revalidatePath("/projects");
  revalidatePath("/goals");
  revalidatePath("/planner");
  return { ok: true };
}

export async function addProjectResourceAction(
  rawInput: AddProjectResourceInput
): Promise<{ ok: boolean; error?: string }> {
  const parsed = addProjectResourceSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid resource",
    };
  }

  const ctx = await requireProjectAuth();
  if ("error" in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase.from("resources").insert({
    user_id: ctx.user.id,
    project_id: parsed.data.projectId,
    goal_id: parsed.data.goalId || null,
    title: parsed.data.title,
    url: parsed.data.url || null,
    resource_type: parsed.data.resourceType,
    status: "saved",
  });

  if (error) return { ok: false, error: "Unable to attach resource." };

  revalidatePath("/projects");
  revalidatePath("/resources");
  return { ok: true };
}
