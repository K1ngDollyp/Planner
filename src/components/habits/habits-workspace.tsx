"use client";

import { useMemo, useState, useTransition } from "react";
import {
  Archive,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Edit3,
  Grid,
  ListChecks,
  Pause,
  Play,
  Plus,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  addDaysIso,
  formatShortDateLabel,
  formatWeekdayShort,
  getMonthCalendarDates,
  getWeekDates,
  parseIsoDate,
} from "@/lib/domain/dates";
import {
  calculateHabitConsistency,
  isHabitScheduledOnDate,
} from "@/lib/domain/habits";
import { setHabitStateAction, toggleHabitLogAction } from "@/lib/actions/habits";
import { HabitEditorModal } from "@/components/habits/habit-editor-modal";
import { BlueprintsModal } from "@/components/blueprints-modal";
import type { HabitsWorkspaceData } from "@/lib/data/habits";
import type { Habit } from "@/types/database";

type HabitTab = "daily" | "weekly" | "monthly" | "archived";

export function HabitsWorkspace({
  data,
  openNewOnMount = false,
}: {
  data: HabitsWorkspaceData;
  openNewOnMount?: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<HabitTab>("weekly");
  const [showStreaks, setShowStreaks] = useState(
    data.preferences?.streak_display_enabled ?? true
  );

  const [selectedDate, setSelectedDate] = useState(data.todayIso);
  const initialDt = parseIsoDate(data.todayIso);
  const [calYear, setCalYear] = useState(initialDt.getUTCFullYear());
  const [calMonth, setCalMonth] = useState(initialDt.getUTCMonth() + 1);
  const [calendarHabitFilter, setCalendarHabitFilter] = useState("all");

  const [editorOpen, setEditorOpen] = useState(openNewOnMount);
  const [blueprintsOpen, setBlueprintsOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  const weekStartPref = data.profile?.week_start ?? 1;
  const weekDates = useMemo(
    () => getWeekDates(selectedDate, weekStartPref),
    [selectedDate, weekStartPref]
  );

  const activeHabits = useMemo(
    () => data.habits.filter((h) => !h.is_archived),
    [data.habits]
  );
  const archivedHabits = useMemo(
    () => data.habits.filter((h) => h.is_archived),
    [data.habits]
  );

  const logsByHabit = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const log of data.logs) {
      if (!log.completed) continue;
      const set = map.get(log.habit_id) ?? new Set<string>();
      set.add(log.log_date);
      map.set(log.habit_id, set);
    }
    return map;
  }, [data.logs]);

  const consistencyByHabit = useMemo(() => {
    const map = new Map<string, ReturnType<typeof calculateHabitConsistency>>();
    for (const habit of data.habits) {
      const habitLogs = data.logs.filter((l) => l.habit_id === habit.id);
      map.set(
        habit.id,
        calculateHabitConsistency({
          habit,
          logs: habitLogs,
          todayIso: data.todayIso,
          weekStart: weekStartPref,
        })
      );
    }
    return map;
  }, [data.habits, data.logs, data.todayIso, weekStartPref]);

  const unpausedHabits = activeHabits.filter((h) => !h.is_paused);
  const avgConsistency30d =
    unpausedHabits.length > 0
      ? Math.round(
          unpausedHabits.reduce(
            (sum, h) =>
              sum + (consistencyByHabit.get(h.id)?.consistencyRate30d ?? 0),
            0
          ) / unpausedHabits.length
        )
      : 0;

  const todayScheduledHabits = unpausedHabits.filter((h) =>
    isHabitScheduledOnDate(h, data.todayIso)
  );
  const todayDoneCount = todayScheduledHabits.filter((h) =>
    logsByHabit.get(h.id)?.has(data.todayIso)
  ).length;

  const goalMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const g of data.goals) m.set(g.id, g.title);
    return m;
  }, [data.goals]);

  const calendarCells = useMemo(
    () => getMonthCalendarDates(calYear, calMonth, weekStartPref),
    [calYear, calMonth, weekStartPref]
  );

  const monthTitle = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(calYear, calMonth - 1, 1)));

  return (
    <div className="content section-content">
      <div className="section-page-heading">
        <div>
          <div className="eyebrow">
            <span className="spark">✳</span>CONSISTENCY OVER INTENSITY
          </div>
          <h1>
            Habits <span>&amp; routines.</span>
          </h1>
          <p className="welcome-sub">
            Measure sustainable consistency rates and trends—never fragile all-or-nothing streaks alone.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setBlueprintsOpen(true)}
            className="rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[11px] font-medium hover:border-[#8976da] cursor-pointer"
          >
            Habit bundles
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingHabit(null);
              setEditorOpen(true);
            }}
            className="setup-button cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> New habit
          </button>
        </div>
      </div>

      {!data.isSupabaseConfigured && (
        <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-[12px] text-amber-200">
          Connect Supabase in <code>.env.local</code> to create habits and record daily completions.
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
        <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3.5 py-3">
          <div className="text-[9px] font-semibold tracking-wider text-[var(--dim)]">
            TODAY&apos;S CHECK-INS
          </div>
          <div className="text-[20px] font-medium mt-1">
            {todayScheduledHabits.length > 0
              ? `${todayDoneCount}/${todayScheduledHabits.length}`
              : "—"}
          </div>
        </div>
        <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3.5 py-3">
          <div className="text-[9px] font-semibold tracking-wider text-[var(--dim)]">
            30-DAY CONSISTENCY
          </div>
          <div className="text-[20px] font-medium mt-1 text-[#b4a7ff]">
            {unpausedHabits.length > 0 ? `${avgConsistency30d}%` : "—"}
          </div>
        </div>
        <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3.5 py-3">
          <div className="text-[9px] font-semibold tracking-wider text-[var(--dim)]">
            ACTIVE HABITS
          </div>
          <div className="text-[20px] font-medium mt-1">
            {unpausedHabits.length}
          </div>
        </div>
        <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3.5 py-3">
          <div className="text-[9px] font-semibold tracking-wider text-[var(--dim)]">
            PAUSED / ARCHIVED
          </div>
          <div className="text-[20px] font-medium mt-1">
            {activeHabits.filter((h) => h.is_paused).length} /{" "}
            {archivedHabits.length}
          </div>
        </div>
      </div>

      {/* View Tabs & Optional Streak Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3 mb-5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: "weekly", label: "Weekly Grid", icon: Grid },
              { id: "daily", label: "Daily Checklist", icon: ListChecks },
              { id: "monthly", label: "Monthly Calendar", icon: Calendar },
              { id: "archived", label: `Archived (${archivedHabits.length})`, icon: Archive },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-medium transition cursor-pointer ${
                  tab === item.id
                    ? "bg-[#8170d4]/20 text-[#c5baff] border border-[#8976da]/50"
                    : "text-[var(--muted)] hover:text-[var(--text)] border border-transparent"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <label className="flex items-center gap-2 text-[11px] text-[var(--muted)] cursor-pointer">
          <input
            type="checkbox"
            checked={showStreaks}
            onChange={(e) => setShowStreaks(e.target.checked)}
            className="h-3.5 w-3.5 accent-[#8170d4]"
          />
          Show optional streak count
        </label>
      </div>

      {activeHabits.length === 0 && tab !== "archived" ? (
        <section className="section-empty surface">
          <div className="section-empty-icon">↻</div>
          <h2>Small rhythms build big years.</h2>
          <p>
            Start with one realistic habit connected to a 2027 goal and track your consistency percentage over time.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingHabit(null);
              setEditorOpen(true);
            }}
            className="empty-action cursor-pointer"
          >
            Create your first habit <span>＋</span>
          </button>
        </section>
      ) : tab === "weekly" ? (
        <div className="space-y-4">
          {/* Week Selector */}
          <div className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--panel)] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedDate(addDaysIso(selectedDate, -7))}
                aria-label="Previous week"
                className="p-1 rounded border border-[var(--line)] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(data.todayIso)}
                className="rounded border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-[11px] cursor-pointer"
              >
                This week
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(addDaysIso(selectedDate, 7))}
                aria-label="Next week"
                className="p-1 rounded border border-[var(--line)] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <span className="text-[12px] font-medium ml-1">
                {formatShortDateLabel(weekDates[0]!)} –{" "}
                {formatShortDateLabel(weekDates[6]!)}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12px] min-w-[740px]">
              <thead>
                <tr className="border-b border-[var(--line)] text-[10px] uppercase tracking-wider text-[var(--dim)]">
                  <th className="py-3 px-4">Habit</th>
                  {weekDates.map((iso) => (
                    <th key={iso} className="py-3 px-2 text-center">
                      <div>{formatWeekdayShort(iso)}</div>
                      <div
                        className={
                          iso === data.todayIso ? "text-[#b4a7ff]" : ""
                        }
                      >
                        {iso.slice(8, 10)}
                      </div>
                    </th>
                  ))}
                  <th className="py-3 px-3 text-right">30d Consistency</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {activeHabits.map((habit) => {
                  const stats = consistencyByHabit.get(habit.id);
                  const completedSet = logsByHabit.get(habit.id) ?? new Set();

                  return (
                    <tr
                      key={habit.id}
                      className={`border-b border-[var(--line)] last:border-0 ${
                        habit.is_paused ? "opacity-60" : ""
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-medium flex items-center gap-2">
                          <span>{habit.name}</span>
                          {habit.is_paused && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] text-amber-200">
                              Paused
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[var(--muted)]">
                          {habit.frequency_type} · {stats?.completedThisWeek ?? 0}/
                          {stats?.weeklyTarget ?? 7} this wk
                          {habit.goal_id
                            ? ` · ${goalMap.get(habit.goal_id) ?? ""}`
                            : ""}
                        </div>
                      </td>

                      {weekDates.map((iso) => {
                        const checked = completedSet.has(iso);
                        const scheduled = isHabitScheduledOnDate(habit, iso);
                        return (
                          <td key={iso} className="py-3 px-2 text-center">
                            <button
                              type="button"
                              disabled={isPending || habit.is_paused}
                              onClick={() =>
                                startTransition(async () => {
                                  await toggleHabitLogAction({
                                    habitId: habit.id,
                                    logDate: iso,
                                    completed: !checked,
                                  });
                                })
                              }
                              aria-label={`Toggle ${habit.name} on ${iso}`}
                              className="inline-flex items-center justify-center p-1 cursor-pointer disabled:opacity-40"
                            >
                              {checked ? (
                                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                              ) : (
                                <Circle
                                  className={`h-5 w-5 ${
                                    scheduled
                                      ? "text-[#b4a7ff]/70"
                                      : "text-[var(--line)]"
                                  }`}
                                />
                              )}
                            </button>
                          </td>
                        );
                      })}

                      <td className="py-3 px-3 text-right">
                        <div className="font-semibold text-[#b4a7ff]">
                          {stats?.consistencyRate30d ?? 0}%
                        </div>
                        <div className="text-[10px] text-[var(--muted)] inline-flex items-center gap-1 justify-end">
                          {(stats?.trendDelta ?? 0) >= 0 ? (
                            <TrendingUp className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <TrendingDown className="h-3 w-3 text-amber-300" />
                          )}
                          {(stats?.trendDelta ?? 0) >= 0 ? "+" : ""}
                          {stats?.trendDelta ?? 0}%
                          {showStreaks && (stats?.currentStreak ?? 0) > 0
                            ? ` · ${stats?.currentStreak}d`
                            : ""}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title={habit.is_paused ? "Resume habit" : "Pause habit"}
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                await setHabitStateAction({
                                  habitId: habit.id,
                                  isPaused: !habit.is_paused,
                                });
                              })
                            }
                            className="p-1 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                          >
                            {habit.is_paused ? (
                              <Play className="h-3.5 w-3.5" />
                            ) : (
                              <Pause className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            title="Edit habit"
                            onClick={() => {
                              setEditingHabit(habit);
                              setEditorOpen(true);
                            }}
                            className="p-1 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Archive habit"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                await setHabitStateAction({
                                  habitId: habit.id,
                                  isArchived: true,
                                });
                              })
                            }
                            className="p-1 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === "daily" ? (
        <div className="max-w-2xl space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--panel)] px-4 py-2.5">
            <span className="text-[13px] font-medium">
              Checklist for {selectedDate}
            </span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="rounded border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-[12px]"
            />
          </div>

          {unpausedHabits.map((habit) => {
            const checked = logsByHabit.get(habit.id)?.has(selectedDate) ?? false;
            const scheduled = isHabitScheduledOnDate(habit, selectedDate);
            const stats = consistencyByHabit.get(habit.id);

            return (
              <div
                key={habit.id}
                className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4"
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await toggleHabitLogAction({
                          habitId: habit.id,
                          logDate: selectedDate,
                          completed: !checked,
                        });
                      })
                    }
                    className="cursor-pointer"
                  >
                    {checked ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <Circle className="h-5 w-5 text-[#b4a7ff]" />
                    )}
                  </button>
                  <div>
                    <div
                      className={`text-[14px] font-medium ${
                        checked ? "line-through text-[var(--dim)]" : ""
                      }`}
                    >
                      {habit.name}
                    </div>
                    <div className="text-[11px] text-[var(--muted)]">
                      {scheduled ? "Scheduled today" : "Optional bonus day"} ·{" "}
                      {stats?.consistencyRate30d ?? 0}% 30d consistency
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingHabit(habit);
                    setEditorOpen(true);
                  }}
                  className="text-[11px] text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                >
                  Edit
                </button>
              </div>
            );
          })}
        </div>
      ) : tab === "monthly" ? (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (calMonth === 1) {
                    setCalMonth(12);
                    setCalYear((y) => y - 1);
                  } else {
                    setCalMonth((m) => m - 1);
                  }
                }}
                className="p-1.5 rounded border border-[var(--line)] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-[14px] font-medium">{monthTitle}</span>
              <button
                type="button"
                onClick={() => {
                  if (calMonth === 12) {
                    setCalMonth(1);
                    setCalYear((y) => y + 1);
                  } else {
                    setCalMonth((m) => m + 1);
                  }
                }}
                className="p-1.5 rounded border border-[var(--line)] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <select
              value={calendarHabitFilter}
              onChange={(e) => setCalendarHabitFilter(e.target.value)}
              className="rounded-md border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-[12px]"
            >
              <option value="all">All active habits (completion ratio)</option>
              {activeHabits.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.slice(0, 7).map((cell) => (
              <div
                key={`hdr-${cell.iso}`}
                className="text-center text-[10px] font-semibold uppercase tracking-wider text-[var(--dim)] py-1"
              >
                {formatWeekdayShort(cell.iso)}
              </div>
            ))}

            {calendarCells.map((cell) => {
              const targetHabits =
                calendarHabitFilter === "all"
                  ? unpausedHabits.filter((h) =>
                      isHabitScheduledOnDate(h, cell.iso)
                    )
                  : activeHabits.filter((h) => h.id === calendarHabitFilter);

              const completedCount = targetHabits.filter((h) =>
                logsByHabit.get(h.id)?.has(cell.iso)
              ).length;
              const ratio =
                targetHabits.length > 0
                  ? completedCount / targetHabits.length
                  : 0;

              return (
                <div
                  key={cell.iso}
                  onClick={() => {
                    if (calendarHabitFilter !== "all") {
                      const checked =
                        logsByHabit.get(calendarHabitFilter)?.has(cell.iso) ??
                        false;
                      startTransition(async () => {
                        await toggleHabitLogAction({
                          habitId: calendarHabitFilter,
                          logDate: cell.iso,
                          completed: !checked,
                        });
                      });
                    }
                  }}
                  className={`min-h-[68px] rounded-lg border p-2 flex flex-col justify-between ${
                    calendarHabitFilter !== "all" ? "cursor-pointer" : ""
                  } ${
                    ratio === 1 && targetHabits.length > 0
                      ? "border-emerald-500/40 bg-emerald-500/15"
                      : ratio > 0
                      ? "border-[#8976da]/50 bg-[#8170d4]/15"
                      : cell.inCurrentMonth
                      ? "border-[var(--line)] bg-[var(--bg)]"
                      : "border-[var(--line)]/40 bg-[var(--bg)]/30 opacity-45"
                  }`}
                >
                  <span className="text-[11px] font-medium">
                    {Number(cell.iso.slice(8, 10))}
                  </span>
                  {targetHabits.length > 0 && (
                    <span className="text-[10px] text-[var(--muted)]">
                      {completedCount}/{targetHabits.length}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Archived Tab */
        <div className="space-y-2.5">
          {archivedHabits.length === 0 ? (
            <div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 text-center text-[12px] text-[var(--muted)]">
              No archived habits.
            </div>
          ) : (
            archivedHabits.map((habit) => (
              <div
                key={habit.id}
                className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4"
              >
                <div>
                  <div className="text-[13px] font-medium">{habit.name}</div>
                  <div className="text-[11px] text-[var(--muted)]">
                    {habit.frequency_type}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(async () => {
                      await setHabitStateAction({
                        habitId: habit.id,
                        isArchived: false,
                      });
                    })
                  }
                  className="rounded-md border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-[11px] cursor-pointer"
                >
                  Restore habit
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {editorOpen && (
        <HabitEditorModal
          habit={editingHabit}
          todayIso={data.todayIso}
          categories={data.categories}
          goals={data.goals}
          onClose={() => {
            setEditorOpen(false);
            setEditingHabit(null);
          }}
        />
      )}

      {blueprintsOpen && (
        <BlueprintsModal
          todayIso={data.todayIso}
          onClose={() => setBlueprintsOpen(false)}
        />
      )}
    </div>
  );
}
