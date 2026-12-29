"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Download, Loader2, Trash2 } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { updateSettingsAction } from "@/lib/actions/auth";
import { deleteAccountAction } from "@/lib/actions/account";
import type { Profile, ThemeMode, UserPreferences } from "@/types/database";

const TIMEZONES = [
  "Africa/Lagos",
  "UTC",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Asia/Dubai",
  "Asia/Singapore",
  "Africa/Nairobi",
  "Africa/Johannesburg",
];

const CURRENCIES = ["NGN", "USD", "EUR", "GBP", "KES", "ZAR", "CAD"];

type SettingsFormProps = {
  profile: Profile | null;
  preferences: UserPreferences | null;
  userEmail: string | null;
  isSupabaseConfigured: boolean;
  isAuthenticated: boolean;
};

export function SettingsForm({
  profile,
  preferences,
  userEmail,
  isSupabaseConfigured,
  isAuthenticated,
}: SettingsFormProps) {
  const { theme: activeTheme, setTheme } = useTheme();
  const [isPending, startTransition] = useTransition();
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [timezone, setTimezone] = useState(profile?.timezone ?? "Africa/Lagos");
  const [currency, setCurrency] = useState(profile?.currency ?? "NGN");
  const [secondaryCurrency, setSecondaryCurrency] = useState(
    profile?.secondary_currency ?? ""
  );
  const [weekStart, setWeekStart] = useState(profile?.week_start ?? 1);
  const [workStartTime, setWorkStartTime] = useState(
    profile?.work_start_time?.slice(0, 5) ?? "08:00"
  );
  const [workEndTime, setWorkEndTime] = useState(
    profile?.work_end_time?.slice(0, 5) ?? "17:00"
  );
  const [selectedTheme, setSelectedTheme] = useState<ThemeMode>(
    preferences?.theme ?? activeTheme
  );

  const [notificationsEnabled, setNotificationsEnabled] = useState(
    preferences?.notifications_enabled ?? true
  );
  const [deadlineReminders, setDeadlineReminders] = useState(
    preferences?.deadline_reminders ?? true
  );
  const [habitReminders, setHabitReminders] = useState(
    preferences?.habit_reminders ?? true
  );
  const [reviewReminders, setReviewReminders] = useState(
    preferences?.review_reminders ?? true
  );
  const [streakDisplayEnabled, setStreakDisplayEnabled] = useState(
    preferences?.streak_display_enabled ?? true
  );

  // Account deletion confirmation
  const [showDeleteZone, setShowDeleteZone] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function handleThemeSelect(next: ThemeMode) {
    setSelectedTheme(next);
    setTheme(next);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatusMessage(null);

    startTransition(async () => {
      const res = await updateSettingsAction({
        fullName,
        timezone,
        currency,
        secondaryCurrency: secondaryCurrency || null,
        weekStart,
        workStartTime,
        workEndTime,
        theme: selectedTheme,
        notificationsEnabled,
        deadlineReminders,
        habitReminders,
        reviewReminders,
        streakDisplayEnabled,
      });

      if (!res.ok) {
        setStatusMessage({
          type: "error",
          text: res.error ?? "Unable to save settings.",
        });
        return;
      }

      setStatusMessage({
        type: "success",
        text: "Your workspace preferences have been saved.",
      });
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-3xl">
      {!isSupabaseConfigured && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-[12px] text-amber-200">
          Theme changes apply immediately in your browser. Connect Supabase in <code>.env.local</code> to persist profile and reminder settings across devices.
        </div>
      )}

      {statusMessage && (
        <div
          className={`rounded-lg border px-4 py-3 text-[12px] flex items-center gap-2 ${
            statusMessage.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-red-500/30 bg-red-500/10 text-red-200"
          }`}
        >
          {statusMessage.type === "success" && <Check className="h-4 w-4" />}
          {statusMessage.text}
        </div>
      )}

      {/* Profile */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-medium">Profile &amp; identity</h2>
            <p className="text-[11px] text-[var(--muted)]">
              {userEmail ? `Signed in as ${userEmail}` : "Personal workspace details"}
            </p>
          </div>
          <Link
            href="/onboarding"
            className="text-[11px] text-[#b4a7ff] hover:underline"
          >
            Re-open 2027 onboarding →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-medium text-[var(--muted)] mb-1.5">
              Full name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[13px]"
            />
          </div>
        </div>
      </section>

      {/* Appearance */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 space-y-4">
        <div>
          <h2 className="text-[15px] font-medium">Appearance</h2>
          <p className="text-[11px] text-[var(--muted)]">
            Dark-first by design, with full light and system theme support.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {(["dark", "light", "system"] as ThemeMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => handleThemeSelect(mode)}
              className={`rounded-lg border px-4 py-2.5 text-[12px] font-medium capitalize transition cursor-pointer ${
                selectedTheme === mode
                  ? "border-[#8976da] bg-[#8170d4]/20 text-[var(--text)]"
                  : "border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </section>

      {/* Time, Calendar & Currency */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 space-y-4">
        <div>
          <h2 className="text-[15px] font-medium">Time, calendar &amp; currency</h2>
          <p className="text-[11px] text-[var(--muted)]">
            Used for daily boundaries, weekly reviews, and financial targets.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-[11px] font-medium text-[var(--muted)] mb-1.5">
              Timezone
            </label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[13px]"
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--muted)] mb-1.5">
              Primary currency
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[13px]"
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--muted)] mb-1.5">
              Secondary currency (optional)
            </label>
            <select
              value={secondaryCurrency}
              onChange={(e) => setSecondaryCurrency(e.target.value)}
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[13px]"
            >
              <option value="">None</option>
              {CURRENCIES.filter((c) => c !== currency).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--muted)] mb-1.5">
              Week starts on
            </label>
            <select
              value={weekStart}
              onChange={(e) => setWeekStart(Number(e.target.value))}
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[13px]"
            >
              <option value={1}>Monday</option>
              <option value={0}>Sunday</option>
              <option value={6}>Saturday</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--muted)] mb-1.5">
              Workday start
            </label>
            <input
              type="time"
              value={workStartTime}
              onChange={(e) => setWorkStartTime(e.target.value)}
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[13px]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--muted)] mb-1.5">
              Workday end
            </label>
            <input
              type="time"
              value={workEndTime}
              onChange={(e) => setWorkEndTime(e.target.value)}
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[13px]"
            />
          </div>
        </div>
      </section>

      {/* Reminders & Habit Display */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 space-y-3">
        <div className="mb-2">
          <h2 className="text-[15px] font-medium">Notifications &amp; tracking preferences</h2>
          <p className="text-[11px] text-[var(--muted)]">
            Control reminders and optional habit streak indicators.
          </p>
        </div>

        {[
          {
            label: "Enable workspace notifications",
            checked: notificationsEnabled,
            onChange: setNotificationsEnabled,
          },
          {
            label: "Deadline & milestone reminders",
            checked: deadlineReminders,
            onChange: setDeadlineReminders,
          },
          {
            label: "Habit schedule check-ins",
            checked: habitReminders,
            onChange: setHabitReminders,
          },
          {
            label: "Weekly & monthly review reminders",
            checked: reviewReminders,
            onChange: setReviewReminders,
          },
          {
            label: "Show optional habit streaks alongside consistency %",
            checked: streakDisplayEnabled,
            onChange: setStreakDisplayEnabled,
          },
        ].map((item) => (
          <label
            key={item.label}
            className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-[12px] cursor-pointer"
          >
            <span>{item.label}</span>
            <input
              type="checkbox"
              checked={item.checked}
              onChange={(e) => item.onChange(e.target.checked)}
              className="h-4 w-4 accent-[#8170d4]"
            />
          </label>
        ))}
      </section>

      <div className="flex items-center justify-end">
        <button
          type="submit"
          disabled={isPending || (!isAuthenticated && isSupabaseConfigured)}
          className="inline-flex items-center gap-2 rounded-lg border border-[#8976da] bg-[#8170d4] px-5 py-2.5 text-[13px] font-medium text-white hover:bg-[#9685eb] disabled:opacity-60 cursor-pointer"
        >
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Save preferences
        </button>
      </div>

      {/* Data Portability & Account Management (Section 12) */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 space-y-4">
        <div>
          <h2 className="text-[15px] font-medium">Your data &amp; account</h2>
          <p className="text-[11px] text-[var(--muted)]">
            Export a portable JSON archive of your entire 2027 OS workspace or permanently delete your account data.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--line)] bg-[var(--bg)] p-4">
          <div>
            <div className="text-[13px] font-medium">Export personal data</div>
            <div className="text-[11px] text-[var(--muted)]">
              Downloads goals, milestones, tasks, habits, focus sessions, journal entries, finances, and reviews as JSON.
            </div>
          </div>
          <a
            href="/api/account/export"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--panel)] px-3.5 py-2 text-[12px] font-medium hover:border-[#8976da]"
          >
            <Download className="h-3.5 w-3.5" /> Download JSON
          </a>
        </div>

        <div className="rounded-lg border border-red-500/25 bg-red-500/5 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[13px] font-medium text-red-200">
                Delete account &amp; workspace data
              </div>
              <div className="text-[11px] text-[var(--muted)]">
                Permanently removes your personal records and uploaded Vision Board images.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowDeleteZone((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 px-3 py-1.5 text-[11px] text-red-300 hover:bg-red-500/10 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {showDeleteZone ? "Cancel" : "Delete account"}
            </button>
          </div>

          {showDeleteZone && (
            <div className="pt-2 border-t border-red-500/20 space-y-2.5">
              {deleteError && (
                <div className="text-[11px] text-red-300">{deleteError}</div>
              )}
              <label className="block text-[11px] text-[var(--muted)]">
                Type <strong className="text-red-200">DELETE MY ACCOUNT</strong> to confirm:
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE MY ACCOUNT"
                  className="flex-1 min-w-[200px] rounded-md border border-red-500/30 bg-[var(--bg)] px-3 py-1.5 text-[12px]"
                />
                <button
                  type="button"
                  disabled={isPending || deleteConfirmText.trim() !== "DELETE MY ACCOUNT"}
                  onClick={() => {
                    setDeleteError(null);
                    startTransition(async () => {
                      const res = await deleteAccountAction(deleteConfirmText);
                      if (res && !res.ok) {
                        setDeleteError(res.error ?? "Unable to delete account.");
                      }
                    });
                  }}
                  className="rounded-md bg-red-600 px-3.5 py-1.5 text-[12px] font-medium text-white disabled:opacity-40 cursor-pointer"
                >
                  Permanently Delete
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </form>
  );
}
