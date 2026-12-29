/**
 * Timezone-safe date and recurrence helpers used across Planner, Tasks, Habits, and Reviews.
 */

export function getTodayInTimezone(timezone = "Africa/Lagos"): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());

    const year = parts.find((p) => p.type === "year")?.value;
    const month = parts.find((p) => p.type === "month")?.value;
    const day = parts.find((p) => p.type === "day")?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback to UTC ISO date if invalid timezone provided
  }
  return new Date().toISOString().slice(0, 10);
}

export function parseIsoDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y || 2027, (m || 1) - 1, d || 1));
}

export function formatIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const dt = parseIsoDate(isoDate);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatIsoDate(dt);
}

export function getDayOfWeek(isoDate: string): number {
  return parseIsoDate(isoDate).getUTCDay(); // 0 = Sun ... 6 = Sat
}

export function getWeekStartIso(isoDate: string, weekStart = 1): string {
  const currentDow = getDayOfWeek(isoDate);
  const diff = (currentDow - weekStart + 7) % 7;
  return addDaysIso(isoDate, -diff);
}

export function getWeekDates(anchorIsoDate: string, weekStart = 1): string[] {
  const start = getWeekStartIso(anchorIsoDate, weekStart);
  return Array.from({ length: 7 }, (_, idx) => addDaysIso(start, idx));
}

export function getMonthCalendarDates(
  year: number,
  month1Based: number,
  weekStart = 1
): Array<{ iso: string; inCurrentMonth: boolean }> {
  const firstOfMonth = new Date(Date.UTC(year, month1Based - 1, 1));
  const firstIso = formatIsoDate(firstOfMonth);
  const gridStartIso = getWeekStartIso(firstIso, weekStart);

  const cells: Array<{ iso: string; inCurrentMonth: boolean }> = [];
  for (let i = 0; i < 42; i++) {
    const iso = addDaysIso(gridStartIso, i);
    const dt = parseIsoDate(iso);
    cells.push({
      iso,
      inCurrentMonth:
        dt.getUTCFullYear() === year && dt.getUTCMonth() === month1Based - 1,
    });
  }
  return cells;
}

export function computeNextRecurrenceDate(
  baseIsoDate: string,
  rule: string | null | undefined
): string | null {
  if (!rule) return null;
  switch (rule) {
    case "daily":
      return addDaysIso(baseIsoDate, 1);
    case "weekdays": {
      let next = addDaysIso(baseIsoDate, 1);
      while (getDayOfWeek(next) === 0 || getDayOfWeek(next) === 6) {
        next = addDaysIso(next, 1);
      }
      return next;
    }
    case "weekly":
      return addDaysIso(baseIsoDate, 7);
    case "monthly": {
      const dt = parseIsoDate(baseIsoDate);
      dt.setUTCMonth(dt.getUTCMonth() + 1);
      return formatIsoDate(dt);
    }
    default:
      return null;
  }
}

export function formatShortDateLabel(isoDate: string): string {
  const dt = parseIsoDate(isoDate);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export function formatWeekdayShort(isoDate: string): string {
  const dt = parseIsoDate(isoDate);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: "UTC",
  }).format(dt);
}
