import "server-only";
import { connection } from "next/server";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getAiConfiguration } from "@/lib/ai/provider";
import type { Profile } from "@/types/database";

export interface AssistantWorkspaceData {
  isSupabaseConfigured: boolean;
  isAuthenticated: boolean;
  userEmail: string | null;
  profile: Profile | null;
  aiConfigured: boolean;
  aiProviderLabel: string;
}

export async function getAssistantWorkspaceData(): Promise<AssistantWorkspaceData> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  const ai = getAiConfiguration();
  const aiLabel = ai.isConfigured
    ? `${ai.provider} (${ai.model})`
    : "Grounded Local Mode (set AI_API_KEY to enable LLM synthesis)";

  if (!isConfigured) {
    return {
      isSupabaseConfigured: false,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      aiConfigured: ai.isConfigured,
      aiProviderLabel: aiLabel,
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
        aiConfigured: ai.isConfigured,
        aiProviderLabel: aiLabel,
      };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    return {
      isSupabaseConfigured: true,
      isAuthenticated: true,
      userEmail: user.email ?? null,
      profile: (profile as Profile | null) ?? null,
      aiConfigured: ai.isConfigured,
      aiProviderLabel: aiLabel,
    };
  } catch {
    return {
      isSupabaseConfigured: isConfigured,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      aiConfigured: ai.isConfigured,
      aiProviderLabel: aiLabel,
    };
  }
}
