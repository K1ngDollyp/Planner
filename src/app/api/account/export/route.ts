import { NextResponse } from "next/server";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const EXPORT_TABLES = [
  "profiles",
  "user_preferences",
  "life_categories",
  "annual_visions",
  "goals",
  "goal_metrics",
  "milestones",
  "projects",
  "tasks",
  "subtasks",
  "habits",
  "habit_logs",
  "focus_sessions",
  "journal_entries",
  "financial_goals",
  "financial_contributions",
  "resources",
  "weekly_reviews",
  "monthly_reviews",
  "notifications",
  "activity_logs",
  "vision_board_items",
] as const;

export async function GET() {
  if (!getSupabaseConfig().isConfigured) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const exported: Record<string, unknown> = {
    exported_at: new Date().toISOString(),
    application: "2027 OS",
    user_id: user.id,
    email: user.email,
    data: {},
  };

  const results = await Promise.all(
    EXPORT_TABLES.map(async (table) => {
      const col = table === "profiles" ? "id" : "user_id";
      const { data } = await supabase.from(table).select("*").eq(col, user.id);
      return [table, data ?? []] as const;
    })
  );

  const dataBag: Record<string, unknown[]> = {};
  for (const [table, rows] of results) {
    dataBag[table] = rows;
  }
  exported.data = dataBag;

  const dateStamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(exported, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="2027-os-export-${dateStamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
