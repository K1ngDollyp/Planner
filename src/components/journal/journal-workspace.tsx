"use client";

import { useMemo, useState, useTransition } from "react";
import { Edit3, Loader2, Lock, Plus, Search, Trash2, X } from "lucide-react";
import {
  deleteJournalEntryAction,
  upsertJournalEntryAction,
} from "@/lib/actions/journal";
import type { JournalWorkspaceData } from "@/lib/data/journal";
import type { JournalEntry, JournalEntryType } from "@/types/database";

const TEMPLATE_PROMPTS: Record<
  JournalEntryType,
  Array<{ key: string; label: string; placeholder: string }>
> = {
  daily: [
    {
      key: "accomplished",
      label: "What did I accomplish?",
      placeholder: "Concrete progress made today...",
    },
    {
      key: "went_well",
      label: "What went well?",
      placeholder: "Moments of clarity, energy, or discipline...",
    },
    {
      key: "improve",
      label: "What could have gone better?",
      placeholder: "Honest friction or distractions noticed...",
    },
    {
      key: "learned",
      label: "What did I learn?",
      placeholder: "Insights to carry forward...",
    },
    {
      key: "tomorrow",
      label: "What is important tomorrow?",
      placeholder: "Top focus for tomorrow...",
    },
  ],
  weekly: [
    {
      key: "achievements",
      label: "Biggest achievements",
      placeholder: "Wins and milestones moved forward this week...",
    },
    {
      key: "unfinished",
      label: "Unfinished priorities",
      placeholder: "Items still open and why...",
    },
    {
      key: "challenges",
      label: "Main challenges",
      placeholder: "Bottlenecks or unexpected constraints...",
    },
    {
      key: "lessons",
      label: "Lessons learned",
      placeholder: "Patterns observed about your energy and schedule...",
    },
    {
      key: "adjustments",
      label: "Adjustments for next week",
      placeholder: "Practical changes for the coming week...",
    },
  ],
  monthly: [
    {
      key: "goal_progress",
      label: "Progress against goals",
      placeholder: "How did this month move your 2027 goals?",
    },
    {
      key: "achievements",
      label: "Major achievements",
      placeholder: "Defining outcomes from this month...",
    },
    {
      key: "improvements",
      label: "Areas requiring improvement",
      placeholder: "Habits or systems needing recalibration...",
    },
    {
      key: "reconsider",
      label: "Goals to reconsider",
      placeholder: "Any commitments that need pausing or re-scoping?",
    },
    {
      key: "next_month",
      label: "Next month's priorities",
      placeholder: "Primary focus for next month...",
    },
  ],
  freeform: [
    {
      key: "body",
      label: "Reflection",
      placeholder: "Write freely...",
    },
  ],
};

const MOODS = ["Focused", "Grounded", "Energized", "Stretched", "Reflective", "Calm"];

export function JournalWorkspace({
  data,
  openNewOnMount = false,
}: {
  data: JournalWorkspaceData;
  openNewOnMount?: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [typeFilter, setTypeFilter] = useState<"all" | JournalEntryType>("all");
  const [search, setSearch] = useState("");

  const [editorOpen, setEditorOpen] = useState(openNewOnMount);
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [entryType, setEntryType] = useState<JournalEntryType>("daily");
  const [title, setTitle] = useState(`Daily Reflection — ${data.todayIso}`);
  const [entryDate, setEntryDate] = useState(data.todayIso);
  const [mood, setMood] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [relatedGoalIds, setRelatedGoalIds] = useState<string[]>([]);
  const [content, setContent] = useState<Record<string, string>>({});

  const goalMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const g of data.goals) m.set(g.id, g.title);
    return m;
  }, [data.goals]);

  const filteredEntries = useMemo(() => {
    return data.entries.filter((entry) => {
      if (typeFilter !== "all" && entry.entry_type !== typeFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const inTitle = entry.title.toLowerCase().includes(q);
        const inBody = Object.values(entry.content ?? {}).some((val) =>
          String(val).toLowerCase().includes(q)
        );
        const inTags = (entry.tags ?? []).some((t) =>
          t.toLowerCase().includes(q)
        );
        if (!inTitle && !inBody && !inTags) return false;
      }
      return true;
    });
  }, [data.entries, typeFilter, search]);

  function openNewEntry(template: JournalEntryType = "daily") {
    setEditingEntry(null);
    setEntryType(template);
    const label =
      template === "daily"
        ? "Daily Reflection"
        : template === "weekly"
        ? "Weekly Reflection"
        : template === "monthly"
        ? "Monthly Reflection"
        : "Journal Note";
    setTitle(`${label} — ${data.todayIso}`);
    setEntryDate(data.todayIso);
    setMood("");
    setTagsInput("");
    setRelatedGoalIds([]);
    setContent({});
    setError(null);
    setEditorOpen(true);
  }

  function openEditEntry(entry: JournalEntry) {
    setEditingEntry(entry);
    setEntryType(entry.entry_type);
    setTitle(entry.title);
    setEntryDate(entry.entry_date);
    setMood(entry.mood ?? "");
    setTagsInput((entry.tags ?? []).join(", "));
    setRelatedGoalIds(entry.related_goal_ids ?? []);
    setContent(entry.content ?? {});
    setError(null);
    setEditorOpen(true);
  }

  function toggleRelatedGoal(gid: string) {
    setRelatedGoalIds((prev) =>
      prev.includes(gid) ? prev.filter((id) => id !== gid) : [...prev, gid]
    );
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsedTags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    startTransition(async () => {
      const res = await upsertJournalEntryAction({
        id: editingEntry?.id,
        entryType,
        title,
        entryDate,
        content,
        mood: mood || null,
        tags: parsedTags,
        relatedGoalIds,
      });

      if (!res.ok) {
        setError(res.error ?? "Unable to save reflection");
        return;
      }
      setEditorOpen(false);
    });
  }

  return (
    <div className="content section-content">
      <div className="section-page-heading">
        <div>
          <div className="eyebrow">
            <span className="spark">✳</span>PERSONAL REFLECTION
          </div>
          <h1>
            Journal <span>&amp; reflection.</span>
          </h1>
          <p className="welcome-sub flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-[#b4a7ff]" />
            Private structured reflections protected by owner-only Row Level Security.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openNewEntry("daily")}
          className="setup-button cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> New entry
        </button>
      </div>

      {/* Quick Template Launchers */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
        {(
          [
            {
              type: "daily",
              title: "Daily Reflection",
              sub: "5 guided end-of-day prompts",
            },
            {
              type: "weekly",
              title: "Weekly Reflection",
              sub: "Wins, friction & next-week reset",
            },
            {
              type: "monthly",
              title: "Monthly Reflection",
              sub: "Goal alignment & course correction",
            },
            {
              type: "freeform",
              title: "Freeform Note",
              sub: "Unstructured private thinking",
            },
          ] as const
        ).map((tpl) => (
          <button
            key={tpl.type}
            type="button"
            onClick={() => openNewEntry(tpl.type)}
            className="text-left rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3.5 hover:border-[#8976da]/60 transition cursor-pointer"
          >
            <div className="text-[12px] font-medium text-[var(--text)]">
              + {tpl.title}
            </div>
            <div className="text-[10px] text-[var(--muted)] mt-0.5">
              {tpl.sub}
            </div>
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3 mb-5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(["all", "daily", "weekly", "monthly", "freeform"] as const).map(
            (t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-md px-3 py-1.5 text-[11px] font-medium capitalize cursor-pointer ${
                  typeFilter === t
                    ? "bg-[#8170d4]/20 text-[#c5baff] border border-[#8976da]/50"
                    : "text-[var(--muted)]"
                }`}
              >
                {t}
              </button>
            )
          )}
        </div>

        <div className="relative">
          <Search className="h-3.5 w-3.5 text-[var(--dim)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search private entries..."
            className="rounded-md border border-[var(--line)] bg-[var(--panel)] pl-8 pr-2.5 py-1.5 text-[11px] w-52"
          />
        </div>
      </div>

      {filteredEntries.length === 0 ? (
        <section className="section-empty surface">
          <div className="section-empty-icon">✎</div>
          <h2>Your private reflection log is clear.</h2>
          <p>
            Choose a daily, weekly, monthly, or freeform template above to document lessons and sharpen self-awareness.
          </p>
        </section>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {filteredEntries.map((entry) => {
            const prompts = TEMPLATE_PROMPTS[entry.entry_type] ?? [];
            return (
              <article
                key={entry.id}
                className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[#8170d4]/20 px-2 py-0.5 uppercase font-semibold tracking-wider text-[#c5baff]">
                        {entry.entry_type}
                      </span>
                      <span className="text-[var(--muted)]">
                        {entry.entry_date}
                      </span>
                      {entry.mood && (
                        <span className="rounded border border-[var(--line)] bg-[var(--bg)] px-2 py-0.5 text-[var(--muted)]">
                          {entry.mood}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditEntry(entry)}
                        aria-label="Edit entry"
                        className="p-1 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => {
                            await deleteJournalEntryAction(entry.id);
                          })
                        }
                        aria-label="Delete entry"
                        className="p-1 text-[var(--muted)] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-[15px] font-medium m-0">{entry.title}</h3>

                  <div className="space-y-1.5 text-[12px]">
                    {prompts.map((p) => {
                      const val = entry.content?.[p.key];
                      if (!val) return null;
                      return (
                        <div key={p.key}>
                          <span className="text-[10px] uppercase tracking-wider text-[var(--dim)] block">
                            {p.label}
                          </span>
                          <p className="m-0 text-[var(--muted)] line-clamp-2">
                            {val}
                          </p>
                        </div>
                      );
                    })}
                    {entry.content?.notes && (
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-[var(--dim)] block">
                          Notes
                        </span>
                        <p className="m-0 text-[var(--muted)] line-clamp-2">
                          {entry.content.notes}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {((entry.related_goal_ids ?? []).length > 0 ||
                  (entry.tags ?? []).length > 0) && (
                  <div className="pt-2 border-t border-[var(--line)] flex flex-wrap gap-1.5 text-[10px]">
                    {(entry.related_goal_ids ?? []).map((gid) => (
                      <span
                        key={gid}
                        className="rounded border border-[var(--line)] bg-[var(--bg)] px-2 py-0.5 text-[#c5baff]"
                      >
                        ◎ {goalMap.get(gid) ?? "Goal"}
                      </span>
                    ))}
                    {(entry.tags ?? []).map((tag) => (
                      <span
                        key={tag}
                        className="rounded bg-[var(--bg)] px-1.5 py-0.5 text-[var(--dim)]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Journal Editor Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[18px] font-medium">
                {editingEntry ? "Edit reflection" : "Write reflection"}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1 text-[var(--muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {error && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-200">
                  {error}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Template
                  </label>
                  <select
                    value={entryType}
                    onChange={(e) => {
                      const next = e.target.value as JournalEntryType;
                      setEntryType(next);
                      if (!editingEntry) {
                        setTitle(
                          `${
                            next.charAt(0).toUpperCase() + next.slice(1)
                          } Reflection — ${entryDate}`
                        );
                      }
                    }}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  >
                    <option value="daily">Daily reflection</option>
                    <option value="weekly">Weekly reflection</option>
                    <option value="monthly">Monthly reflection</option>
                    <option value="freeform">Freeform note</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Mood (optional)
                  </label>
                  <select
                    value={mood}
                    onChange={(e) => setMood(e.target.value)}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  >
                    <option value="">Select mood...</option>
                    {MOODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[var(--muted)] mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[13px]"
                />
              </div>

              {/* Template Prompts */}
              <div className="space-y-3">
                {TEMPLATE_PROMPTS[entryType].map((prompt) => (
                  <div key={prompt.key}>
                    <label className="block text-[11px] font-medium text-[var(--muted)] mb-1">
                      {prompt.label}
                    </label>
                    <textarea
                      rows={entryType === "freeform" ? 7 : 2}
                      value={content[prompt.key] ?? ""}
                      onChange={(e) =>
                        setContent((prev) => ({
                          ...prev,
                          [prompt.key]: e.target.value,
                        }))
                      }
                      placeholder={prompt.placeholder}
                      className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
                    />
                  </div>
                ))}
              </div>

              {/* Related Goals */}
              {data.goals.length > 0 && (
                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1.5">
                    Related goals
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {data.goals.map((g) => {
                      const active = relatedGoalIds.includes(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => toggleRelatedGoal(g.id)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] cursor-pointer ${
                            active
                              ? "border-[#8976da] bg-[#8170d4]/20 text-[#c5baff]"
                              : "border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]"
                          }`}
                        >
                          {g.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] text-[var(--muted)] mb-1">
                  Tags (comma separated)
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="clarity, health, career"
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[12px]"
                />
              </div>

              <div className="pt-3 border-t border-[var(--line)] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-lg border border-[var(--line)] px-4 py-2 text-[12px] text-[var(--muted)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#8976da] bg-[#8170d4] px-4 py-2 text-[12px] font-medium text-white cursor-pointer"
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
