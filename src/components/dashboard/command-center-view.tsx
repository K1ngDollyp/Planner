"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Eye, EyeOff, SlidersHorizontal } from "lucide-react";
import { saveDashboardLayoutAction } from "@/lib/actions/account";
import type { DashboardSnapshot } from "@/lib/data/workspace";

type WidgetKey = "overview" | "priorities_week" | "milestones_habits";

const DEFAULT_WIDGET_ORDER: WidgetKey[] = [
  "overview",
  "priorities_week",
  "milestones_habits",
];

const WIDGET_LABELS: Record<WidgetKey, string> = {
  overview: "Annual momentum, active goals & today's focus",
  priorities_week: "Today's priorities & weekly rhythm",
  milestones_habits: "Upcoming milestones & habit summary",
};

function Arrow() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3.25 8h9.5m-4-4 4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CommandCenterView({ snapshot }: { snapshot: DashboardSnapshot }) {
  const [, startTransition] = useTransition();
  const [customizing, setCustomizing] = useState(false);

  const savedLayout = snapshot.preferences?.dashboard_layout ?? [];
  const validSaved = savedLayout.filter((k): k is WidgetKey =>
    DEFAULT_WIDGET_ORDER.includes(k as WidgetKey)
  );

  const [widgetOrder, setWidgetOrder] = useState<WidgetKey[]>(() => {
    if (validSaved.length === 0) return DEFAULT_WIDGET_ORDER;
    const missing = DEFAULT_WIDGET_ORDER.filter((k) => !validSaved.includes(k));
    return [...validSaved, ...missing];
  });
  const [hiddenWidgets, setHiddenWidgets] = useState<WidgetKey[]>(() => {
    if (validSaved.length === 0) return [];
    return DEFAULT_WIDGET_ORDER.filter((k) => !validSaved.includes(k));
  });

  const now = new Date();
  const timezone = snapshot.profile?.timezone ?? "Africa/Lagos";

  const formattedMonth = new Intl.DateTimeFormat("en-US", {
    month: "long",
    timeZone: timezone,
  })
    .format(now)
    .toUpperCase();

  const formattedDayNum = new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    timeZone: timezone,
  }).format(now);

  const formattedWeekday = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: timezone,
  })
    .format(now)
    .toUpperCase();

  const formattedYear = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    timeZone: timezone,
  }).format(now);

  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: timezone,
    }).format(now)
  );
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = snapshot.profile?.full_name?.trim().split(" ")[0];

  // Calculate 2027 annual time elapsed (0% before 2027, 0-100% during 2027)
  const start2027 = new Date("2027-01-01T00:00:00Z").getTime();
  const end2027 = new Date("2027-12-31T23:59:59Z").getTime();
  const yearElapsedPct =
    now.getTime() < start2027
      ? 0
      : now.getTime() > end2027
      ? 100
      : Math.round(((now.getTime() - start2027) / (end2027 - start2027)) * 100);

  const circumference = 239;
  const strokeOffset =
    circumference - (circumference * snapshot.stats.overallProgress) / 100;

  function moveWidget(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= widgetOrder.length) return;
    const copy = [...widgetOrder];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed!);
    setWidgetOrder(copy);
    if (snapshot.isAuthenticated) {
      startTransition(async () => {
        await saveDashboardLayoutAction({ order: copy, hidden: hiddenWidgets });
      });
    }
  }

  function toggleWidgetVisibility(key: WidgetKey) {
    const nextHidden = hiddenWidgets.includes(key)
      ? hiddenWidgets.filter((k) => k !== key)
      : [...hiddenWidgets, key];
    setHiddenWidgets(nextHidden);
    if (snapshot.isAuthenticated) {
      startTransition(async () => {
        await saveDashboardLayoutAction({ order: widgetOrder, hidden: nextHidden });
      });
    }
  }

  const showOnboardingBanner =
    !snapshot.isSupabaseConfigured || !snapshot.profile?.onboarding_completed;

  return (
    <div className="content">
      <section className="welcome-row">
        <div>
          <div className="eyebrow">
            <span className="spark">✳</span> {greeting.toUpperCase()}
            {firstName ? `, ${firstName.toUpperCase()}` : ""} · YOUR YEAR, WITH INTENTION
          </div>
          <h1>
            Make room for <span>what matters.</span>
          </h1>
          <p className="welcome-sub">
            {snapshot.vision?.vision_statement
              ? snapshot.vision.vision_statement
              : "A fresh year is taking shape. Start with the things you want to move forward."}
          </p>
        </div>
        <div className="date-card">
          <span className="date-month">{formattedMonth}</span>
          <strong>{formattedDayNum}</strong>
          <span className="date-day">
            {formattedWeekday} <i /> {formattedYear}
          </span>
        </div>
      </section>

      {showOnboardingBanner && (
        <section className="setup-banner">
          <div className="setup-icon">
            <svg viewBox="0 0 40 40" fill="none">
              <circle
                cx="20"
                cy="20"
                r="15"
                stroke="currentColor"
                strokeWidth="1.2"
                opacity=".5"
              />
              <path
                d="M20 11v9l6 4"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <path
                d="M28.5 10.5 31 8m-22 24 2.5-2.5"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div className="setup-copy">
            <span className="setup-kicker">YOUR 2027 STARTS HERE</span>
            <h2>Build a year that feels like yours.</h2>
            <p>
              {snapshot.isSupabaseConfigured
                ? "Define your 2027 vision, select life categories, and set your top three annual priorities."
                : "Connect your Supabase project or preview the 8-step onboarding flow to structure your 2027 plan."}
            </p>
          </div>
          <Link className="setup-button" href="/onboarding">
            Set up your year <Arrow />
          </Link>
          <div className="banner-orbit orbit-one" />
          <div className="banner-orbit orbit-two" />
        </section>
      )}

      <div className="section-heading">
        <div>
          <h2>Your year at a glance</h2>
          <p>
            2027 calendar elapsed: {yearElapsedPct}% · Timezone: {timezone}
          </p>
        </div>
        <button
          className="text-button flex items-center gap-1.5"
          type="button"
          onClick={() => setCustomizing((v) => !v)}
        >
          <SlidersHorizontal className="h-3 w-3" />
          {customizing ? "Done customizing" : "Customize widgets"}
        </button>
      </div>

      {customizing && (
        <div className="mb-4 rounded-lg border border-[var(--line)] bg-[var(--panel)] p-3.5 space-y-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            Rearrange or hide dashboard sections
          </div>
          {widgetOrder.map((key, idx) => {
            const hidden = hiddenWidgets.includes(key);
            return (
              <div
                key={key}
                className="flex items-center justify-between rounded-md border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[12px]"
              >
                <span className={hidden ? "line-through text-[var(--dim)]" : ""}>
                  {WIDGET_LABELS[key]}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveWidget(idx, -1)}
                    aria-label="Move widget up"
                    className="p-1 rounded hover:bg-[var(--panel)] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === widgetOrder.length - 1}
                    onClick={() => moveWidget(idx, 1)}
                    aria-label="Move widget down"
                    className="p-1 rounded hover:bg-[var(--panel)] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWidgetVisibility(key)}
                    aria-label={hidden ? "Show widget" : "Hide widget"}
                    className="p-1 rounded hover:bg-[var(--panel)] cursor-pointer"
                  >
                    {hidden ? (
                      <EyeOff className="h-3.5 w-3.5 text-[var(--dim)]" />
                    ) : (
                      <Eye className="h-3.5 w-3.5 text-[#b4a7ff]" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {widgetOrder.map((widgetKey) => {
        if (hiddenWidgets.includes(widgetKey)) return null;

        if (widgetKey === "overview") {
          return (
            <section key="overview" className="overview-grid mb-3">
              <article className="metric-card year-card">
                <div className="card-label">
                  ANNUAL MOMENTUM <span className="tiny-info">i</span>
                </div>
                <div className="year-progress">
                  <div className="progress-ring">
                    <svg viewBox="0 0 90 90">
                      <circle className="ring-track" cx="45" cy="45" r="38" />
                      <circle
                        className="ring-value"
                        cx="45"
                        cy="45"
                        r="38"
                        style={{ strokeDashoffset: strokeOffset }}
                      />
                    </svg>
                    <div className="ring-center">
                      <strong>
                        {snapshot.stats.overallProgress}
                        <span>%</span>
                      </strong>
                      <small>progress</small>
                    </div>
                  </div>
                  <div className="year-copy">
                    <strong>
                      {snapshot.stats.totalGoals === 0
                        ? "Your story is unwritten."
                        : `${snapshot.stats.completedGoals} of ${snapshot.stats.totalGoals} goals completed`}
                    </strong>
                    <span>
                      {snapshot.stats.needsAttentionGoals > 0
                        ? `${snapshot.stats.needsAttentionGoals} goal(s) currently need attention.`
                        : "Set a goal to give your year a clear direction."}
                    </span>
                    <Link href="/goals">
                      Explore goal setting <Arrow />
                    </Link>
                  </div>
                </div>
                <div className="metric-footer">
                  <span>2027 OVERALL PROGRESS</span>
                  <b>
                    {snapshot.stats.totalGoals > 0
                      ? `${snapshot.stats.overallProgress}%`
                      : "—"}
                  </b>
                </div>
              </article>

              <article className="metric-card goals-card">
                <div className="card-label">
                  GOALS IN MOTION <span className="metric-symbol">◎</span>
                </div>
                <div className="big-stat">
                  {snapshot.stats.totalGoals > 0 ? snapshot.stats.totalGoals : "—"}
                </div>
                <div className="stat-caption">
                  {snapshot.stats.totalGoals > 0
                    ? `${snapshot.stats.needsAttentionGoals} requiring attention`
                    : "No goals added yet"}
                </div>
                <div className="mini-divider" />
                <div className="goal-legend">
                  <span>
                    <i className="legend-dot violet" />
                    In progress <b>{snapshot.stats.inProgressGoals}</b>
                  </span>
                  <span>
                    <i className="legend-dot muted" />
                    Completed <b>{snapshot.stats.completedGoals}</b>
                  </span>
                </div>
                <Link className="card-link" href="/goals">
                  View your goals <Arrow />
                </Link>
              </article>

              <article className="metric-card focus-card">
                <div className="card-label">
                  TODAY’S FOCUS <span className="metric-symbol">◷</span>
                </div>
                {snapshot.stats.todayFocusMinutes > 0 ||
                snapshot.stats.todayTasksTotal > 0 ? (
                  <div className="mt-4 space-y-1.5">
                    <div className="text-[24px] font-medium">
                      {snapshot.stats.todayFocusMinutes}m
                    </div>
                    <div className="text-[10px] text-[var(--muted)]">
                      {snapshot.stats.todayTasksCompleted}/
                      {snapshot.stats.todayTasksTotal} scheduled tasks completed
                    </div>
                  </div>
                ) : (
                  <div className="focus-empty">
                    <div className="focus-clock">◷</div>
                    <span>
                      There’s space for
                      <br />
                      something meaningful.
                    </span>
                  </div>
                )}
                <Link className="card-link" href="/planner">
                  Plan your day <Arrow />
                </Link>
              </article>
            </section>
          );
        }

        if (widgetKey === "priorities_week") {
          return (
            <section key="priorities_week" className="lower-grid mb-3" id="modules">
              <article className="surface priorities">
                <div className="surface-head">
                  <div>
                    <h3>Today’s priorities</h3>
                    <p>Choose a few things that matter most.</p>
                  </div>
                  <span className="quiet-date">
                    {formattedMonth.slice(0, 3)} {formattedDayNum}
                  </span>
                </div>

                {snapshot.todayPriorities.length > 0 ? (
                  <ul className="mt-4 space-y-2">
                    {snapshot.todayPriorities.map((task) => (
                      <li
                        key={task.id}
                        className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[12px]"
                      >
                        <span
                          className={
                            task.status === "completed"
                              ? "line-through text-[var(--dim)]"
                              : ""
                          }
                        >
                          {task.title}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider text-[#b4a7ff]">
                          {task.priority}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="priority-empty">
                    <div className="empty-art">
                      <div className="empty-sun" />
                      <div className="empty-hill hill-back" />
                      <div className="empty-hill hill-front" />
                      <div className="empty-path" />
                    </div>
                    <strong>A clear page.</strong>
                    <span>Your first priority can start right here.</span>
                    <Link href="/planner" className="add-first">
                      <span>＋</span> Add a priority
                    </Link>
                  </div>
                )}
              </article>

              <article className="surface week-card">
                <div className="surface-head">
                  <div>
                    <h3>Annual priorities</h3>
                    <p>Your top 2027 commitments.</p>
                  </div>
                  <Link
                    href="/onboarding"
                    className="round-action grid place-items-center"
                    aria-label="Edit annual priorities"
                  >
                    ↗
                  </Link>
                </div>

                {snapshot.vision && snapshot.vision.top_priorities.length > 0 ? (
                  <ol className="mt-4 space-y-2.5 list-decimal list-inside text-[12px]">
                    {snapshot.vision.top_priorities.map((item, index) => (
                      <li
                        key={`${item}-${index}`}
                        className="rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5"
                      >
                        {item}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <>
                    <div className="week-empty mt-6">
                      <span className="week-empty-icon">⌁</span>
                      <div>
                        <strong>No annual priorities set yet</strong>
                        <span>Name up to three anchor outcomes in onboarding.</span>
                      </div>
                    </div>
                  </>
                )}
              </article>
            </section>
          );
        }

        return (
          <section key="milestones_habits" className="lower-grid mb-3">
            <article className="surface min-h-[180px]!">
              <div className="surface-head">
                <div>
                  <h3>Upcoming milestones</h3>
                  <p>Checkpoints connected to your annual goals.</p>
                </div>
                <Link href="/goals" className="text-[11px] text-[#b4a7ff]">
                  Roadmap →
                </Link>
              </div>
              {snapshot.upcomingMilestones.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {snapshot.upcomingMilestones.map((ms) => (
                    <li
                      key={ms.id}
                      className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[12px]"
                    >
                      <span>{ms.title}</span>
                      <span className="text-[10px] text-[var(--muted)]">
                        {ms.target_date ?? "No target date"}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-6 text-[11px] text-[var(--muted)]">
                  No active milestones scheduled yet. Create milestones under any goal to track quarterly progress.
                </p>
              )}
            </article>

            <article className="surface min-h-[180px]!">
              <div className="surface-head">
                <div>
                  <h3>Habit consistency</h3>
                  <p>Today&apos;s recurring routines.</p>
                </div>
                <Link href="/habits" className="text-[11px] text-[#b4a7ff]">
                  Habits →
                </Link>
              </div>
              <div className="mt-5">
                <div className="text-[24px] font-medium">
                  {snapshot.stats.habitsTotalActive > 0
                    ? `${snapshot.stats.habitsCompletedToday}/${snapshot.stats.habitsTotalActive}`
                    : "—"}
                </div>
                <p className="text-[11px] text-[var(--muted)] mt-1">
                  {snapshot.stats.habitsTotalActive > 0
                    ? "Active habits completed today"
                    : "No active habits yet. Build small daily routines that support your goals."}
                </p>
              </div>
            </article>
          </section>
        );
      })}

      <section className="bottom-row">
        <div className="gentle-reminder">
          <span>✧</span>
          <p>
            <strong>Consistency over intensity.</strong> A thoughtful plan leaves room for being human.
          </p>
        </div>
        <div className="build-status">
          <span className="status-led" />
          {snapshot.isAuthenticated
            ? "Connected to your private workspace."
            : "Your private space is ready when you are."}
        </div>
      </section>

      <footer className="footer">
        <span>
          2027 OS <i>·</i> Plan with intention. Execute with discipline. Measure your growth.
        </span>
        <span>
          MADE FOR YOUR NEXT CHAPTER <b>✳</b>
        </span>
      </footer>
    </div>
  );
}
