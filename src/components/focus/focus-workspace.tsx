"use client";

import { useMemo } from "react";
import { CheckCircle2, Pause, Play, RotateCcw } from "lucide-react";
import { summarizeFocusSessions } from "@/lib/domain/focus";
import {
  formatTimerClock,
  useFocusTimer,
} from "@/components/focus/focus-timer-provider";
import type { FocusWorkspaceData } from "@/lib/data/focus";
import type { FocusMode } from "@/types/database";

const MODE_PRESETS: Array<{ id: FocusMode; label: string; minutes: number }> = [
  { id: "pomodoro", label: "Pomodoro (25m)", minutes: 25 },
  { id: "short_break", label: "Short Break (5m)", minutes: 5 },
  { id: "long_break", label: "Long Break (15m)", minutes: 15 },
  { id: "custom", label: "Custom Block", minutes: 45 },
];

export function FocusWorkspace({ data }: { data: FocusWorkspaceData }) {
  const {
    state,
    remainingSeconds,
    lastLogNotice,
    configureSession,
    startOrResume,
    pause,
    reset,
    finishAndLog,
  } = useFocusTimer();

  const analytics = useMemo(
    () =>
      summarizeFocusSessions({
        sessions: data.sessions,
        todayIso: data.todayIso,
        weekStart: data.profile?.week_start ?? 1,
      }),
    [data.sessions, data.todayIso, data.profile?.week_start]
  );

  const goalMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const g of data.goals) m.set(g.id, g.title);
    return m;
  }, [data.goals]);

  const progressPct =
    state.plannedMinutes > 0
      ? Math.min(
          100,
          Math.round(
            ((state.plannedMinutes * 60 - remainingSeconds) /
              (state.plannedMinutes * 60)) *
              100
          )
        )
      : 0;

  return (
    <div className="content section-content">
      <div className="section-page-heading">
        <div>
          <div className="eyebrow">
            <span className="spark">✳</span>DEEP WORK ENGINE
          </div>
          <h1>
            Focus <span>sessions.</span>
          </h1>
          <p className="welcome-sub">
            Protect uninterrupted blocks for your goals. Timer state stays active even while you navigate across 2027 OS.
          </p>
        </div>
      </div>

      {lastLogNotice && (
        <div className="mb-4 rounded-lg border border-[#8976da]/40 bg-[#8170d4]/15 px-4 py-2.5 text-[12px] text-[#d5ccff]">
          {lastLogNotice}
        </div>
      )}

      {/* Analytics KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
        <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3.5 py-3">
          <div className="text-[9px] font-semibold tracking-wider text-[var(--dim)]">
            TODAY&apos;S FOCUS
          </div>
          <div className="text-[20px] font-medium mt-1 text-[#b4a7ff]">
            {analytics.dailyMinutes}m
          </div>
        </div>
        <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3.5 py-3">
          <div className="text-[9px] font-semibold tracking-wider text-[var(--dim)]">
            THIS WEEK
          </div>
          <div className="text-[20px] font-medium mt-1">
            {Math.round((analytics.weeklyMinutes / 60) * 10) / 10}h
          </div>
        </div>
        <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3.5 py-3">
          <div className="text-[9px] font-semibold tracking-wider text-[var(--dim)]">
            THIS MONTH
          </div>
          <div className="text-[20px] font-medium mt-1">
            {Math.round((analytics.monthlyMinutes / 60) * 10) / 10}h
          </div>
        </div>
        <div className="rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3.5 py-3">
          <div className="text-[9px] font-semibold tracking-wider text-[var(--dim)]">
            COMPLETED SESSIONS
          </div>
          <div className="text-[20px] font-medium mt-1">
            {analytics.completedSessionsCount}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Main Timer Panel */}
        <section className="lg:col-span-7 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 flex flex-col justify-between gap-6">
          {/* Mode Selector */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {MODE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={state.hasStarted}
                onClick={() =>
                  configureSession({
                    mode: preset.id,
                    plannedMinutes: preset.minutes,
                  })
                }
                className={`rounded-lg border px-3 py-1.5 text-[11px] font-medium transition cursor-pointer disabled:opacity-50 ${
                  state.mode === preset.id
                    ? "border-[#8976da] bg-[#8170d4]/20 text-[#c5baff]"
                    : "border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {state.mode === "custom" && !state.hasStarted && (
            <div className="flex items-center justify-center gap-2 text-[12px]">
              <label className="text-[var(--muted)]">Custom minutes:</label>
              <input
                type="number"
                min={5}
                max={240}
                value={state.plannedMinutes}
                onChange={(e) =>
                  configureSession({
                    plannedMinutes: Math.min(
                      240,
                      Math.max(5, Number(e.target.value) || 25)
                    ),
                  })
                }
                className="w-20 rounded-md border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-center"
              />
            </div>
          )}

          {/* Clock Display */}
          <div className="text-center py-4 space-y-3">
            <div className="text-[64px] sm:text-[76px] font-mono font-light tracking-tight leading-none">
              {formatTimerClock(remainingSeconds)}
            </div>
            <div className="max-w-xs mx-auto h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
              <div
                className="h-full bg-[#8876ef] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="text-[11px] text-[var(--muted)]">
              {state.contextLabel
                ? `Linked to: ${state.contextLabel}`
                : "Select a task, project, or goal below to attribute focus time"}
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {state.isRunning ? (
              <button
                type="button"
                onClick={pause}
                className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/15 px-5 py-2.5 text-[13px] font-medium text-amber-200 cursor-pointer"
              >
                <Pause className="h-4 w-4" /> Pause
              </button>
            ) : (
              <button
                type="button"
                onClick={startOrResume}
                className="inline-flex items-center gap-2 rounded-lg border border-[#8976da] bg-[#8170d4] px-6 py-2.5 text-[13px] font-medium text-white hover:bg-[#9685eb] cursor-pointer"
              >
                <Play className="h-4 w-4" />
                {state.hasStarted ? "Resume" : "Start session"}
              </button>
            )}

            {state.hasStarted && (
              <>
                <button
                  type="button"
                  onClick={() => void finishAndLog()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-[12px] font-medium text-emerald-200 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" /> Finish &amp; log
                </button>
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] px-3.5 py-2.5 text-[12px] text-[var(--muted)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
              </>
            )}
          </div>

          {/* Link to Goal / Project / Task */}
          <div className="grid gap-2.5 sm:grid-cols-3 pt-4 border-t border-[var(--line)]">
            <select
              value={state.goalId}
              onChange={(e) => {
                const gid = e.target.value;
                const label = gid ? goalMap.get(gid) ?? "" : "";
                configureSession({ goalId: gid, contextLabel: label });
              }}
              className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
            >
              <option value="">Link to goal (optional)</option>
              {data.goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>

            <select
              value={state.projectId}
              onChange={(e) => {
                const pid = e.target.value;
                const proj = data.projects.find((p) => p.id === pid);
                configureSession({
                  projectId: pid,
                  goalId: proj?.goal_id ?? state.goalId,
                  contextLabel: proj?.name ?? state.contextLabel,
                });
              }}
              className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
            >
              <option value="">Link to project (optional)</option>
              {data.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={state.taskId}
              onChange={(e) => {
                const tid = e.target.value;
                const task = data.tasks.find((t) => t.id === tid);
                configureSession({
                  taskId: tid,
                  goalId: task?.goal_id ?? state.goalId,
                  projectId: task?.project_id ?? state.projectId,
                  contextLabel: task?.title ?? state.contextLabel,
                });
              }}
              className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
            >
              <option value="">Link to open task (optional)</option>
              {data.tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Focus Breakdown & History */}
        <div className="lg:col-span-5 space-y-4">
          {/* Focus Time by Goal */}
          <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3">
            <h3 className="text-[14px] font-medium m-0">Focus time by goal</h3>
            {analytics.byGoal.length === 0 ? (
              <p className="text-[11px] text-[var(--muted)] m-0">
                Completed focus sessions linked to goals will appear here.
              </p>
            ) : (
              <div className="space-y-2">
                {analytics.byGoal.slice(0, 6).map((row) => (
                  <div
                    key={row.goalId}
                    className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[12px]"
                  >
                    <span className="truncate">
                      {goalMap.get(row.goalId) ?? "Goal"}
                    </span>
                    <span className="text-[#b4a7ff] font-medium shrink-0 ml-2">
                      {row.minutes}m ({row.sessions})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Session History */}
          <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3">
            <h3 className="text-[14px] font-medium m-0">Recent sessions</h3>
            {data.sessions.length === 0 ? (
              <p className="text-[11px] text-[var(--muted)] m-0">
                No recorded sessions yet.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {data.sessions.slice(0, 15).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[12px]"
                  >
                    <div>
                      <span className="capitalize font-medium">
                        {s.mode.replace("_", " ")}
                      </span>
                      {s.goal_id && (
                        <span className="block text-[10px] text-[var(--muted)]">
                          {goalMap.get(s.goal_id)}
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="font-medium text-[#b4a7ff]">
                        {s.actual_minutes}m
                      </span>
                      <span className="block text-[10px] text-[var(--dim)]">
                        {s.started_at.slice(0, 10)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
