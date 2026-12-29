import { NextResponse } from "next/server";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

function escapeIcsText(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll("\n", "\\n");
}

function toIcsDate(isoDate: string): string {
  return isoDate.replaceAll("-", "");
}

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

  const [tasksRes, milestonesRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, title, description, scheduled_date, due_date, status")
      .eq("user_id", user.id)
      .neq("status", "cancelled"),
    supabase
      .from("milestones")
      .select("id, title, description, target_date, status")
      .eq("user_id", user.id)
      .not("target_date", "is", null),
  ]);

  const dtStamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//2027 OS//Personal Execution Platform//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:2027 OS",
  ];

  for (const t of tasksRes.data ?? []) {
    const dateIso = (t.scheduled_date ?? t.due_date) as string | null;
    if (!dateIso) continue;
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:task-${t.id}@2027os`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART;VALUE=DATE:${toIcsDate(dateIso)}`);
    lines.push(`SUMMARY:${escapeIcsText(t.title)}`);
    if (t.description) {
      lines.push(`DESCRIPTION:${escapeIcsText(t.description)}`);
    }
    lines.push(`STATUS:${t.status === "completed" ? "CONFIRMED" : "TENTATIVE"}`);
    lines.push("END:VEVENT");
  }

  for (const m of milestonesRes.data ?? []) {
    const dateIso = m.target_date as string | null;
    if (!dateIso) continue;
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:milestone-${m.id}@2027os`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART;VALUE=DATE:${toIcsDate(dateIso)}`);
    lines.push(`SUMMARY:${escapeIcsText(`Milestone: ${m.title}`)}`);
    if (m.description) {
      lines.push(`DESCRIPTION:${escapeIcsText(m.description)}`);
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");

  return new NextResponse(lines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="2027-os-calendar.ics"',
      "Cache-Control": "no-store",
    },
  });
}
