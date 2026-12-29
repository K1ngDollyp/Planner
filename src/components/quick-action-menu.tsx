"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  Bell,
  BookOpen,
  Check,
  CheckSquare,
  FolderKanban,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Sun,
  Target,
  Timer,
} from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import {
  formatTimerClock,
  useFocusTimer,
} from "@/components/focus/focus-timer-provider";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  syncAndListNotificationsAction,
} from "@/lib/actions/notifications";
import type { AppNotification } from "@/types/database";

const QUICK_ACTIONS = [
  { label: "Create goal", href: "/goals?new=1", icon: Target },
  { label: "Add task", href: "/planner?new=task", icon: CheckSquare },
  { label: "Record habit", href: "/habits?new=log", icon: Repeat },
  { label: "Start focus session", href: "/focus", icon: Timer },
  { label: "Write journal entry", href: "/journal?new=1", icon: BookOpen },
  { label: "Create project", href: "/projects?new=1", icon: FolderKanban },
];

function notificationHref(n: AppNotification): string {
  switch (n.notification_type) {
    case "overdue_tasks":
    case "upcoming_deadline":
      return "/planner";
    case "milestone_deadline":
      return "/goals";
    case "habit_schedule":
      return "/habits";
    case "weekly_review":
    case "monthly_review":
      return "/reviews";
    default:
      return "/";
  }
}

export function TopbarControls() {
  const [quickOpen, setQuickOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isPending, startTransition] = useTransition();

  const quickRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const { resolvedTheme, setTheme } = useTheme();
  const { state: timerState, remainingSeconds, pause, startOrResume } =
    useFocusTimer();

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (quickRef.current && !quickRef.current.contains(event.target as Node)) {
        setQuickOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    }
    if (quickOpen || notifOpen) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [quickOpen, notifOpen]);

  function refreshNotifications() {
    startTransition(async () => {
      const res = await syncAndListNotificationsAction();
      if (res.ok) {
        setNotifications(res.notifications);
        setUnreadCount(res.unreadCount);
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      {/* Persistent Cross-Page Focus Timer Pill */}
      {timerState.hasStarted && (
        <div className="flex items-center gap-1.5 rounded-full border border-[#8976da]/60 bg-[#8170d4]/20 px-2.5 py-1 text-[11px] font-mono text-[#d5ccff]">
          <Link href="/focus" className="flex items-center gap-1.5">
            <Timer className="h-3 w-3 text-[#b4a7ff]" />
            <span>{formatTimerClock(remainingSeconds)}</span>
          </Link>
          <button
            type="button"
            onClick={timerState.isRunning ? pause : startOrResume}
            aria-label={timerState.isRunning ? "Pause timer" : "Resume timer"}
            className="ml-0.5 hover:text-white cursor-pointer"
          >
            {timerState.isRunning ? (
              <Pause className="h-3 w-3" />
            ) : (
              <Play className="h-3 w-3" />
            )}
          </button>
        </div>
      )}

      {/* Quick Action Menu */}
      <div className="relative" ref={quickRef}>
        <button
          type="button"
          onClick={() => {
            setQuickOpen((v) => !v);
            setNotifOpen(false);
          }}
          className="flex items-center gap-1.5 rounded-md border border-[#8976da] bg-[#8170d4] px-2.5 py-1.5 text-[11px] font-medium text-white transition hover:bg-[#9685eb] cursor-pointer"
          aria-expanded={quickOpen}
          aria-haspopup="menu"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Quick action</span>
        </button>

        {quickOpen && (
          <div
            role="menu"
            className="absolute right-0 mt-2 w-52 rounded-lg border border-[var(--line)] bg-[var(--panel)] p-1.5 shadow-xl z-40"
          >
            <div className="px-2.5 py-1 text-[9px] font-semibold tracking-wider text-[var(--dim)] uppercase">
              Quick Actions
            </div>
            {QUICK_ACTIONS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  role="menuitem"
                  onClick={() => setQuickOpen(false)}
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[12px] text-[var(--text)] hover:bg-[var(--panel-2)] transition"
                >
                  <Icon className="h-3.5 w-3.5 text-[var(--violet)]" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Notifications Bell */}
      <div className="relative" ref={notifRef}>
        <button
          type="button"
          onClick={() => {
            const next = !notifOpen;
            setNotifOpen(next);
            setQuickOpen(false);
            if (next) refreshNotifications();
          }}
          aria-label="Notifications"
          className="relative flex h-7 w-7 items-center justify-center rounded-md border border-[var(--line)] bg-[var(--panel)] text-[var(--muted)] hover:text-[var(--text)] transition cursor-pointer"
        >
          <Bell className="h-3.5 w-3.5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[#8170d4] px-1 text-[9px] font-semibold text-white">
              {unreadCount}
            </span>
          )}
        </button>

        {notifOpen && (
          <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3 shadow-2xl z-40 space-y-2.5">
            <div className="flex items-center justify-between border-b border-[var(--line)] pb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                Reminders &amp; Alerts
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={refreshNotifications}
                  title="Check due reminders"
                  className="text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${isPending ? "animate-spin" : ""}`}
                  />
                </button>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await markAllNotificationsReadAction();
                        setNotifications((prev) =>
                          prev.map((n) => ({ ...n, is_read: true }))
                        );
                        setUnreadCount(0);
                      })
                    }
                    className="text-[10px] text-[#b4a7ff] hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>
            </div>

            {notifications.length === 0 ? (
              <div className="py-6 text-center text-[11px] text-[var(--muted)]">
                All caught up. No active deadline, habit, or review reminders right now.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-lg border p-2.5 text-[11px] flex items-start justify-between gap-2 ${
                      n.is_read
                        ? "border-[var(--line)] bg-[var(--bg)]/50 opacity-70"
                        : "border-[#8976da]/40 bg-[#8170d4]/10"
                    }`}
                  >
                    <Link
                      href={notificationHref(n)}
                      onClick={() => setNotifOpen(false)}
                      className="flex-1 min-w-0"
                    >
                      <div className="font-medium text-[var(--text)]">
                        {n.title}
                      </div>
                      {n.message && (
                        <div className="text-[10px] text-[var(--muted)] mt-0.5">
                          {n.message}
                        </div>
                      )}
                    </Link>

                    {!n.is_read && (
                      <button
                        type="button"
                        disabled={isPending}
                        title="Mark read"
                        onClick={() =>
                          startTransition(async () => {
                            await markNotificationReadAction(n.id);
                            setNotifications((prev) =>
                              prev.map((item) =>
                                item.id === n.id
                                  ? { ...item, is_read: true }
                                  : item
                              )
                            );
                            setUnreadCount((c) => Math.max(0, c - 1));
                          })
                        }
                        className="p-1 text-[#b4a7ff] hover:text-white cursor-pointer shrink-0"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Theme Switcher */}
      <button
        type="button"
        onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        aria-label="Toggle color theme"
        title={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} theme`}
        className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--line)] bg-[var(--panel)] text-[var(--muted)] hover:text-[var(--text)] transition cursor-pointer"
      >
        {resolvedTheme === "dark" ? (
          <Sun className="h-3.5 w-3.5" />
        ) : (
          <Moon className="h-3.5 w-3.5" />
        )}
      </button>
    </div>
  );
}
