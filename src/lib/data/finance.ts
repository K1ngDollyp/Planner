import "server-only";
import { connection } from "next/server";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getTodayInTimezone } from "@/lib/domain/dates";
import type {
  FinancialContribution,
  FinancialGoal,
  Profile,
} from "@/types/database";

export interface FinanceWorkspaceData {
  isSupabaseConfigured: boolean;
  isAuthenticated: boolean;
  userEmail: string | null;
  profile: Profile | null;
  todayIso: string;
  defaultCurrency: string;
  secondaryCurrency: string | null;
  fxRateToPrimary: number | null;
  financialGoals: FinancialGoal[];
  contributions: FinancialContribution[];
  annualGoals: Array<{ id: string; title: string }>;
}

export async function getFinanceWorkspaceData(): Promise<FinanceWorkspaceData> {
  await connection();
  const { isConfigured } = getSupabaseConfig();
  const fallbackToday = getTodayInTimezone("Africa/Lagos");

  if (!isConfigured) {
    return {
      isSupabaseConfigured: false,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      todayIso: fallbackToday,
      defaultCurrency: "NGN",
      secondaryCurrency: null,
      fxRateToPrimary: null,
      financialGoals: [],
      contributions: [],
      annualGoals: [],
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
        todayIso: fallbackToday,
        defaultCurrency: "NGN",
        secondaryCurrency: null,
        fxRateToPrimary: null,
        financialGoals: [],
        contributions: [],
        annualGoals: [],
      };
    }

    const { data: profileRow } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    const profile = (profileRow as Profile | null) ?? null;
    const todayIso = getTodayInTimezone(profile?.timezone ?? "Africa/Lagos");

    const [fgRes, contribRes, goalsRes] = await Promise.all([
      supabase
        .from("financial_goals")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("financial_contributions")
        .select("*")
        .eq("user_id", user.id)
        .order("contribution_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(300),
      supabase
        .from("goals")
        .select("id, title")
        .eq("user_id", user.id)
        .eq("is_archived", false)
        .order("title", { ascending: true }),
    ]);

    return {
      isSupabaseConfigured: true,
      isAuthenticated: true,
      userEmail: user.email ?? null,
      profile,
      todayIso,
      defaultCurrency: profile?.currency ?? "NGN",
      secondaryCurrency: profile?.secondary_currency ?? null,
      fxRateToPrimary: profile?.fx_rate_to_primary ?? null,
      financialGoals: (fgRes.data as FinancialGoal[]) ?? [],
      contributions: (contribRes.data as FinancialContribution[]) ?? [],
      annualGoals: goalsRes.data ?? [],
    };
  } catch {
    return {
      isSupabaseConfigured: isConfigured,
      isAuthenticated: false,
      userEmail: null,
      profile: null,
      todayIso: fallbackToday,
      defaultCurrency: "NGN",
      secondaryCurrency: null,
      fxRateToPrimary: null,
      financialGoals: [],
      contributions: [],
      annualGoals: [],
    };
  }
}
