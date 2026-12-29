"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { addDaysIso } from "@/lib/domain/dates";
import { buildAnalyticsSnapshot } from "@/lib/domain/analytics";
import type { AnalyticsWorkspaceData } from "@/lib/data/analytics";

type RangePreset = "7d" | "30d" | "90d" | "annual" | "custom";

export function AnalyticsWorkspace({ data }: { data: AnalyticsWorkspaceData }) {
  const [preset, setPreset] = useState<RangePreset>("30d");
  const [customStart, setCustomStart] = useState(
    addDaysIso(data.todayIso, -29)
  );
  const [customEnd, setCustomEnd] = useState(data.todayIso);

  const { startIso, endIso } = useMemo(() => {
    if (preset === "7d") {
      return {
        startIso: addDaysIso(data.todayIso, -6),
        endIso: data.todayIso,
      };
    }
    if (preset === "30d") {
      return {
        startIso: addDaysIso(data.todayIso, -29),
        endIso: data.todayIso,
      };
    }
    if (preset === "90d") {
      return {
        startIso: addDaysIso(data.todayIso, -89),
        endIso: data.todayIso,
      };
    }
    if (preset === "annual") {
      const year = data.todayIso.startsWith("2027") ? "2027" : data.todayIso.slice(0, 4);
      return {
        startIso: `${year}-01-01`,
        endIso: `${year}-12-31`,
      };
    }
    return {
      startIso: customStart <= customEnd ? customStart : customEnd,
      endIso: customEnd >= customStart ? customEnd : customStart,
    };
  }, [preset, data.todayIso, customStart, customEnd]);

  const snapshot = useMemo(
    () =>
      buildAnalyticsSnapshot({
        rangeStartIso: startIso,
        rangeEndIso: endIso,
        categories: data.categories,
        goals: data.goals,
        milestones: data.milestones,
        projects: data.projects,
        tasks: data.tasks,
        habits: data.habits,
        habitLogs: data.habitLogs,
        focusSessions: data.focusSessions,
      }),
    [
      startIso,
      endIso,
      data.categories,
      data.goals,
      data.milestones,
      data.projects,
      data.tasks,
      data.habits,
      data.habitLogs,
      data.focusSessions,
    ]
  );

  const hasAnyRecords =
    data.goals.length > 0 ||
    data.tasks.length > 0 ||
    data.habits.length > 0 ||
    data.focusSessions.length > 0;

  return (
    <div className="content section-content">
      <div className="section-page-heading">
        <div>
          <div className="eyebrow">
            <span className="spark">✳</span>MEASURE YOUR GROWTH
          </div>
          <h1>
            Performance <span>analytics.</span>
          </h1>
          <p className="welcome-sub">
            100% database-verified metrics separating completed execution from planned commitments.
          </p>
        </div>
      </div>

      {/* Date Range Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--panel)] px-4 py-3 mb-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "7d", label: "Last 7 Days" },
              { id: "30d", label: "Last 30 Days" },
              { id: "90d", label: "Last 90 Days" },
              { id: "annual", label: "Full Year" },
              { id: "custom", label: "Custom Range" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPreset(item.id)}
              className={`rounded-md px-3 py-1.5 text-[11px] font-medium cursor-pointer ${
                preset === item.id
                  ? "bg-[#8170d4]/20 text-[#c5baff] border border-[#8976da]/50"
                  : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {preset === "custom" ? (
          <div className="flex items-center gap-2 text-[11px]">
            <input
              type="date"
              value={customStart}
              onChange={(e) => e.target.value && setCustomStart(e.target.value)}
              className="rounded border border-[var(--line)] bg-[var(--bg)] px-2 py-1"
            />
            <span className="text-[var(--muted)]">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => e.target.value && setCustomEnd(e.target.value)}
              className="rounded border border-[var(--line)] bg-[var(--bg)] px-2 py-1"
            />
          </div>
        ) : (
          <span className="text-[11px] text-[var(--muted)]">
            Window: {startIso} → {endIso}
          </span>
        )}
      </div>

      {/* Annual + Selected Window KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 mb-5">
        {[
          {
            label: "GOALS COMPLETED",
            value: `${snapshot.annual.goalsCompleted}/${snapshot.annual.goalsCreated}`,
          },
          {
            label: "GOALS IN MOTION",
            value: snapshot.annual.goalsInProgress,
          },
          {
            label: "MILESTONES",
            value: `${snapshot.annual.milestoneCompletionPct}%`,
          },
          {
            label: "TASKS COMPLETED",
            value: snapshot.rangeSummary.tasksCompleted,
          },
          {
            label: "TASKS PLANNED",
            value: snapshot.rangeSummary.tasksPlanned,
          },
          {
            label: "POSTPONED",
            value: snapshot.rangeSummary.tasksPostponed,
          },
          {
            label: "HABIT CONSISTENCY",
            value: `${snapshot.rangeSummary.habitConsistencyPct}%`,
          },
          {
            label: "FOCUS HOURS",
            value: `${
              Math.round((snapshot.rangeSummary.focusMinutes / 60) * 10) / 10
            }h`,
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-3"
          >
            <div className="text-[8px] font-semibold tracking-wider text-[var(--dim)]">
              {kpi.label}
            </div>
            <div className="text-[17px] font-medium mt-1 text-[var(--text)]">
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {!hasAnyRecords ? (
        <section className="section-empty surface">
          <div className="section-empty-icon">◩</div>
          <h2>Analytics populate strictly from real database records.</h2>
          <p>
            No fabricated statistics are ever shown here. Add your first goals, tasks, habits, or focus sessions to see live visual performance charts.
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {/* Row 1: Completed vs Planned Activity Trend & Focus Time Chart */}
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3">
              <div>
                <h3 className="text-[14px] font-medium m-0">
                  Completed vs. Planned Tasks
                </h3>
                <p className="text-[11px] text-[var(--muted)] m-0">
                  Distinguishes scheduled commitments from verified task completions.
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={snapshot.activityTrendSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#292a2e" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: "#929198" }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 10, fill: "#929198" }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#151618",
                        borderColor: "#292a2e",
                        fontSize: "11px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Bar
                      dataKey="plannedTasks"
                      name="Planned"
                      fill="#4f4d59"
                      radius={[3, 3, 0, 0]}
                    />
                    <Bar
                      dataKey="completedTasks"
                      name="Completed"
                      fill="#8876ef"
                      radius={[3, 3, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3">
              <div>
                <h3 className="text-[14px] font-medium m-0">
                  Focus Duration Trend (minutes)
                </h3>
                <p className="text-[11px] text-[var(--muted)] m-0">
                  Verified deep-work minutes logged across {snapshot.rangeSummary.focusSessionsCount} completed session(s).
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={snapshot.activityTrendSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#292a2e" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: "#929198" }}
                    />
                    <YAxis tick={{ fontSize: 10, fill: "#929198" }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#151618",
                        borderColor: "#292a2e",
                        fontSize: "11px",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="focusMinutes"
                      name="Focus Minutes"
                      stroke="#a99aff"
                      fill="#8876ef"
                      fillOpacity={0.25}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Row 2: Goal Progress Chart & Category / Priority Performance */}
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3">
              <div>
                <h3 className="text-[14px] font-medium m-0">
                  Goal Progress (%)
                </h3>
                <p className="text-[11px] text-[var(--muted)] m-0">
                  Calculated completion across active annual goals.
                </p>
              </div>
              {snapshot.goalProgressSeries.length === 0 ? (
                <p className="text-[12px] text-[var(--muted)] py-12 text-center">
                  No active goals yet.
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={snapshot.goalProgressSeries}
                      layout="vertical"
                      margin={{ left: 16 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#292a2e" />
                      <XAxis
                        type="number"
                        domain={[0, 100]}
                        tick={{ fontSize: 10, fill: "#929198" }}
                      />
                      <YAxis
                        type="category"
                        dataKey="title"
                        width={120}
                        tick={{ fontSize: 10, fill: "#929198" }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#151618",
                          borderColor: "#292a2e",
                          fontSize: "11px",
                        }}
                      />
                      <Bar
                        dataKey="progress"
                        name="Progress %"
                        fill="#a99aff"
                        radius={[0, 4, 4, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3">
              <div>
                <h3 className="text-[14px] font-medium m-0">
                  {snapshot.categoryPerformanceSeries.length > 0
                    ? "Category Performance (Avg Goal %)"
                    : "Execution by Priority Level"}
                </h3>
                <p className="text-[11px] text-[var(--muted)] m-0">
                  {snapshot.categoryPerformanceSeries.length > 0
                    ? "Average calculated goal progress per life category."
                    : "Planned vs. completed tasks broken down by priority."}
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {snapshot.categoryPerformanceSeries.length > 0 ? (
                    <BarChart data={snapshot.categoryPerformanceSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#292a2e" />
                      <XAxis
                        dataKey="category"
                        tick={{ fontSize: 10, fill: "#929198" }}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tick={{ fontSize: 10, fill: "#929198" }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#151618",
                          borderColor: "#292a2e",
                          fontSize: "11px",
                        }}
                      />
                      <Bar
                        dataKey="avgProgress"
                        name="Avg Progress %"
                        fill="#7cc8a2"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  ) : (
                    <BarChart data={snapshot.priorityProgressSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#292a2e" />
                      <XAxis
                        dataKey="priority"
                        tick={{ fontSize: 10, fill: "#929198" }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 10, fill: "#929198" }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#151618",
                          borderColor: "#292a2e",
                          fontSize: "11px",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Bar
                        dataKey="planned"
                        name="Planned"
                        fill="#4f4d59"
                        radius={[3, 3, 0, 0]}
                      />
                      <Bar
                        dataKey="completed"
                        name="Completed"
                        fill="#8876ef"
                        radius={[3, 3, 0, 0]}
                      />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Life Balance Wheel (Radar Chart) */}
          {snapshot.categoryPerformanceSeries.length >= 3 && (
            <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3">
              <div>
                <h3 className="text-[14px] font-medium m-0">
                  2027 Life Balance Wheel
                </h3>
                <p className="text-[11px] text-[var(--muted)] m-0">
                  Compare average goal progress across your life categories to spot neglected areas early.
                </p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={snapshot.categoryPerformanceSeries}>
                    <PolarGrid stroke="#292a2e" />
                    <PolarAngleAxis dataKey="category" tick={{ fontSize: 11, fill: "#c8c6cd" }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9, fill: "#7b7a86" }} />
                    <Radar
                      name="Avg Progress %"
                      dataKey="avgProgress"
                      stroke="#a99aff"
                      fill="#8876ef"
                      fillOpacity={0.35}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#151618",
                        borderColor: "#292a2e",
                        fontSize: "11px",
                      }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Row 3: Habit Completion Heatmap & Goal Timeline */}
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-[14px] font-medium m-0">
                    Habit Completion Heatmap
                  </h3>
                  <p className="text-[11px] text-[var(--muted)] m-0">
                    Daily scheduled habit completion intensity across the window.
                  </p>
                </div>
                <span className="text-[11px] font-medium text-[#b4a7ff]">
                  {snapshot.rangeSummary.habitConsistencyPct}% consistency
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {snapshot.habitHeatmap.slice(-90).map((cell) => {
                  const bg =
                    cell.scheduled === 0
                      ? "bg-[var(--bg)] border-[var(--line)]/50"
                      : cell.ratio >= 1
                      ? "bg-emerald-400 border-emerald-300"
                      : cell.ratio >= 0.5
                      ? "bg-[#8876ef] border-[#a99aff]"
                      : cell.ratio > 0
                      ? "bg-[#8876ef]/40 border-[#8876ef]/50"
                      : "bg-[var(--bg)] border-[var(--line)]";
                  return (
                    <div
                      key={cell.date}
                      title={`${cell.date}: ${cell.completed}/${cell.scheduled} habits`}
                      className={`h-4 w-4 rounded-xs border ${bg}`}
                    />
                  );
                })}
              </div>
            </section>

            <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 space-y-3">
              <div>
                <h3 className="text-[14px] font-medium m-0">Goal Timeline</h3>
                <p className="text-[11px] text-[var(--muted)] m-0">
                  Start-to-target schedule spans and current completion.
                </p>
              </div>

              {snapshot.goalProgressSeries.length === 0 ? (
                <p className="text-[12px] text-[var(--muted)]">
                  No active goals to plot on timeline.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-56 overflow-y-auto">
                  {snapshot.goalProgressSeries.map((g) => (
                    <div key={g.id} className="space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span className="font-medium">{g.title}</span>
                        <span className="text-[var(--muted)]">
                          {g.startDate} → {g.targetDate} ({g.progress}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--bg)] overflow-hidden">
                        <div
                          className="h-full bg-[#8876ef]"
                          style={{ width: `${g.progress}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
