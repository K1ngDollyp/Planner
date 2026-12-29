import "server-only";
import { connection } from "next/server";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type {
  LifeCategory,
  Profile,
  ResourceItem,
  VisionBoardItem,
} from "@/types/database";

export interface ResourcesWorkspaceData {
  isSupabaseConfigured: boolean;
  isAuthenticated: boolean;
  userEmail: string | null;
  profile: Profile | null;
  resources: ResourceItem[];
  goals: Array<{ id: string; title: string }>;
  projects: Array<{ id: string; name: string }>;
}

export async function getResourcesWorkspaceData(): Promise<ResourcesWorkspaceData> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return {
      isSupabaseConfigured: false,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      resources: [],
      goals: [],
      projects: [],
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        isSupabaseConfigured: true,
        isAuthenticated: false,
        userEmail: null,
        profile: null,
        resources: [],
        goals: [],
        projects: [],
      };
    }

    const [profileRes, resourcesRes, goalsRes, projectsRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase
        .from("resources")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("goals")
        .select("id, title")
        .eq("user_id", user.id)
        .eq("is_archived", false)
        .order("title", { ascending: true }),
      supabase
        .from("projects")
        .select("id, name")
        .eq("user_id", user.id)
        .neq("status", "archived")
        .order("name", { ascending: true }),
    ]);

    return {
      isSupabaseConfigured: true,
      isAuthenticated: true,
      userEmail: user.email ?? null,
      profile: (profileRes.data as Profile | null) ?? null,
      resources: ((resourcesRes.data as ResourceItem[]) ?? []).map((r) => ({
        ...r,
        tags: Array.isArray(r.tags) ? r.tags : [],
      })),
      goals: goalsRes.data ?? [],
      projects: projectsRes.data ?? [],
    };
  } catch {
    return {
      isSupabaseConfigured: isConfigured,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      resources: [],
      goals: [],
      projects: [],
    };
  }
}

export interface VisionWorkspaceData {
  isSupabaseConfigured: boolean;
  isAuthenticated: boolean;
  userId: string | null;
  userEmail: string | null;
  profile: Profile | null;
  visionStatement: string | null;
  categories: LifeCategory[];
  items: VisionBoardItem[];
}

export async function getVisionWorkspaceData(): Promise<VisionWorkspaceData> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return {
      isSupabaseConfigured: false,
      isAuthenticated: false,
      userId: null,
      userEmail: null,
      profile: null,
      visionStatement: null,
      categories: [],
      items: [],
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        isSupabaseConfigured: true,
        isAuthenticated: false,
        userId: null,
        userEmail: null,
        profile: null,
        visionStatement: null,
        categories: [],
        items: [],
      };
    }

    const [profileRes, visionRes, categoriesRes, itemsRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase
        .from("annual_visions")
        .select("vision_statement")
        .eq("user_id", user.id)
        .eq("year", 2027)
        .maybeSingle(),
      supabase
        .from("life_categories")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_archived", false)
        .order("sort_order", { ascending: true }),
      supabase
        .from("vision_board_items")
        .select("*")
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }),
    ]);

    const rawItems = (itemsRes.data as VisionBoardItem[]) ?? [];
    const itemsWithSignedUrls = await Promise.all(
      rawItems.map(async (item) => {
        if (!item.image_path) return item;
        const { data: signed } = await supabase.storage
          .from("vision-board")
          .createSignedUrl(item.image_path, 3600);
        return {
          ...item,
          signed_image_url: signed?.signedUrl ?? null,
        };
      })
    );

    return {
      isSupabaseConfigured: true,
      isAuthenticated: true,
      userId: user.id,
      userEmail: user.email ?? null,
      profile: (profileRes.data as Profile | null) ?? null,
      visionStatement: visionRes.data?.vision_statement ?? null,
      categories: (categoriesRes.data as LifeCategory[]) ?? [],
      items: itemsWithSignedUrls,
    };
  } catch {
    return {
      isSupabaseConfigured: isConfigured,
      isAuthenticated: false,
      userId: null,
      userEmail: null,
      profile: null,
      visionStatement: null,
      categories: [],
      items: [],
    };
  }
}
