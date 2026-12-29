"use client";

import { useMemo, useState, useTransition } from "react";
import {
  Edit3,
  ExternalLink,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  deleteResourceAction,
  updateResourceStatusAction,
  upsertResourceAction,
} from "@/lib/actions/resources-vision";
import type { ResourcesWorkspaceData } from "@/lib/data/resources-vision";
import type { ResourceItem, ResourceType } from "@/types/database";

const RESOURCE_TYPES: Array<{ id: ResourceType; label: string }> = [
  { id: "article", label: "Article" },
  { id: "book", label: "Book" },
  { id: "course", label: "Course" },
  { id: "video", label: "Video" },
  { id: "documentation", label: "Documentation" },
  { id: "website", label: "Website" },
  { id: "note", label: "Note" },
];

export function ResourcesWorkspace({
  data,
}: {
  data: ResourcesWorkspaceData;
}) {
  const [isPending, startTransition] = useTransition();
  const [typeFilter, setTypeFilter] = useState<"all" | ResourceType>("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [goalFilter, setGoalFilter] = useState("all");
  const [search, setSearch] = useState("");

  // Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ResourceItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [url, setUrl] = useState("");
  const [resourceType, setResourceType] = useState<ResourceType>("article");
  const [status, setStatus] = useState<"saved" | "in_progress" | "completed">(
    "saved"
  );
  const [goalId, setGoalId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [progressCurrent, setProgressCurrent] = useState("0");
  const [progressTotal, setProgressTotal] = useState("");
  const [unit, setUnit] = useState("pages");
  const [rating, setRating] = useState("");
  const [keyTakeaways, setKeyTakeaways] = useState("");

  const goalMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const g of data.goals) m.set(g.id, g.title);
    return m;
  }, [data.goals]);

  const projectMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of data.projects) m.set(p.id, p.name);
    return m;
  }, [data.projects]);

  const filtered = useMemo(() => {
    return data.resources.filter((r) => {
      if (typeFilter !== "all" && r.resource_type !== typeFilter) return false;
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (goalFilter !== "all" && r.goal_id !== goalFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const inTitle = r.title.toLowerCase().includes(q);
        const inDesc = (r.description ?? "").toLowerCase().includes(q);
        const inTags = (r.tags ?? []).some((t) =>
          t.toLowerCase().includes(q)
        );
        if (!inTitle && !inDesc && !inTags) return false;
      }
      return true;
    });
  }, [data.resources, typeFilter, statusFilter, goalFilter, search]);

  function openNew() {
    setEditingItem(null);
    setTitle("");
    setDescription("");
    setUrl("");
    setResourceType("article");
    setStatus("saved");
    setGoalId("");
    setProjectId("");
    setTagsInput("");
    setProgressCurrent("0");
    setProgressTotal("");
    setUnit("pages");
    setRating("");
    setKeyTakeaways("");
    setError(null);
    setEditorOpen(true);
  }

  function openEdit(item: ResourceItem) {
    setEditingItem(item);
    setTitle(item.title);
    setDescription(item.description ?? "");
    setUrl(item.url ?? "");
    setResourceType(item.resource_type);
    setStatus(item.status);
    setGoalId(item.goal_id ?? "");
    setProjectId(item.project_id ?? "");
    setTagsInput((item.tags ?? []).join(", "));
    setProgressCurrent(String(item.progress_current ?? 0));
    setProgressTotal(
      item.progress_total !== null && item.progress_total !== undefined
        ? String(item.progress_total)
        : ""
    );
    setUnit(item.unit ?? "pages");
    setRating(item.rating ? String(item.rating) : "");
    setKeyTakeaways(item.key_takeaways ?? "");
    setError(null);
    setEditorOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsedTags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    startTransition(async () => {
      const res = await upsertResourceAction({
        id: editingItem?.id,
        goalId: goalId || null,
        projectId: projectId || null,
        title,
        description,
        url,
        resourceType,
        tags: parsedTags,
        status,
        progressCurrent: Number(progressCurrent || 0),
        progressTotal: progressTotal ? Number(progressTotal) : null,
        unit: unit.trim() || null,
        rating: rating ? Number(rating) : null,
        keyTakeaways: keyTakeaways.trim() || null,
      });

      if (!res.ok) {
        setError(res.error ?? "Unable to save resource");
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
            <span className="spark">✳</span>KNOWLEDGE CURATION
          </div>
          <h1>
            Resource <span>library.</span>
          </h1>
          <p className="welcome-sub">
            Organize books, courses, documentation, articles, and notes directly alongside the goals and projects they support.
          </p>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="setup-button cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> Add resource
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3 mb-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTypeFilter("all")}
            className={`rounded-md px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
              typeFilter === "all"
                ? "bg-[#8170d4]/20 text-[#c5baff] border border-[#8976da]/50"
                : "text-[var(--muted)]"
            }`}
          >
            All ({data.resources.length})
          </button>
          {RESOURCE_TYPES.map((rt) => (
            <button
              key={rt.id}
              type="button"
              onClick={() => setTypeFilter(rt.id)}
              className={`rounded-md px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                typeFilter === rt.id
                  ? "bg-[#8170d4]/20 text-[#c5baff] border border-[#8976da]/50"
                  : "text-[var(--muted)]"
              }`}
            >
              {rt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[var(--dim)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search library..."
              className="rounded-md border border-[var(--line)] bg-[var(--panel)] pl-8 pr-2.5 py-1.5 text-[11px] w-44"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[11px]"
          >
            <option value="all">All statuses</option>
            <option value="saved">Saved</option>
            <option value="in_progress">In progress</option>
            <option value="completed">Completed</option>
          </select>

          <select
            value={goalFilter}
            onChange={(e) => setGoalFilter(e.target.value)}
            className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-2.5 py-1.5 text-[11px] max-w-[160px]"
          >
            <option value="all">All goals</option>
            {data.goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <section className="section-empty surface">
          <div className="section-empty-icon">❐</div>
          <h2>Your resource library is empty.</h2>
          <p>
            Save high-signal books, courses, articles, and reference documentation linked to your active goals.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="empty-action cursor-pointer"
          >
            Add first resource <span>＋</span>
          </button>
        </section>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="rounded bg-[#8170d4]/20 px-2 py-0.5 uppercase font-semibold tracking-wider text-[#c5baff]">
                    {item.resource_type}
                  </span>
                  <span className="text-[var(--dim)]">
                    Added {item.created_at.slice(0, 10)}
                  </span>
                </div>

                <h3 className="text-[14px] font-medium m-0 leading-snug">
                  {item.title}
                </h3>

                {item.description && (
                  <p className="text-[11px] text-[var(--muted)] m-0 line-clamp-2">
                    {item.description}
                  </p>
                )}

                {item.progress_total ? (
                  <div className="space-y-1 pt-1">
                    <div className="flex justify-between text-[10px] text-[var(--muted)]">
                      <span>
                        {item.progress_current ?? 0} / {item.progress_total}{" "}
                        {item.unit ?? "units"}
                      </span>
                      <span className="text-[#b4a7ff] font-medium">
                        {Math.min(
                          100,
                          Math.round(
                            ((item.progress_current ?? 0) /
                              Math.max(1, item.progress_total)) *
                              100
                          )
                        )}
                        %
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
                      <div
                        className="h-full bg-[#8876ef]"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              ((item.progress_current ?? 0) /
                                Math.max(1, item.progress_total)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : null}

                {item.rating ? (
                  <div className="text-[11px] text-amber-300">
                    {"★".repeat(item.rating)}
                    {"☆".repeat(Math.max(0, 5 - item.rating))}
                  </div>
                ) : null}

                <div className="flex flex-wrap gap-1.5 text-[10px]">
                  {item.goal_id && (
                    <span className="rounded border border-[var(--line)] bg-[var(--bg)] px-2 py-0.5 text-[#c5baff]">
                      ◎ {goalMap.get(item.goal_id)}
                    </span>
                  )}
                  {item.project_id && (
                    <span className="rounded border border-[var(--line)] bg-[var(--bg)] px-2 py-0.5 text-[var(--muted)]">
                      ⊞ {projectMap.get(item.project_id)}
                    </span>
                  )}
                  {(item.tags ?? []).map((t) => (
                    <span
                      key={t}
                      className="rounded bg-[var(--bg)] px-1.5 py-0.5 text-[var(--dim)]"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-2.5 border-t border-[var(--line)] flex items-center justify-between gap-2">
                <select
                  value={item.status}
                  aria-label="Resource completion status"
                  onChange={(e) =>
                    startTransition(async () => {
                      await updateResourceStatusAction(
                        item.id,
                        e.target.value as "saved" | "in_progress" | "completed"
                      );
                    })
                  }
                  className="rounded border border-[var(--line)] bg-[var(--bg)] px-2 py-1 text-[11px]"
                >
                  <option value="saved">Saved</option>
                  <option value="in_progress">In progress</option>
                  <option value="completed">Completed</option>
                </select>

                <div className="flex items-center gap-1.5">
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-[#b4a7ff] mr-1"
                    >
                      Open <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="p-1 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await deleteResourceAction(item.id);
                      })
                    }
                    className="p-1 text-[var(--muted)] hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 shadow-2xl my-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[18px] font-medium">
                {editingItem ? "Edit resource" : "Add resource"}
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

              <div>
                <label className="block text-[11px] text-[var(--muted)] mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Designing Data-Intensive Applications"
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[13px]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Resource type
                  </label>
                  <select
                    value={resourceType}
                    onChange={(e) =>
                      setResourceType(e.target.value as ResourceType)
                    }
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  >
                    {RESOURCE_TYPES.map((rt) => (
                      <option key={rt.id} value={rt.id}>
                        {rt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Completion status
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(
                        e.target.value as "saved" | "in_progress" | "completed"
                      )
                    }
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  >
                    <option value="saved">Saved</option>
                    <option value="in_progress">In progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[var(--muted)] mb-1">
                  URL (optional, https://...)
                </label>
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[12px]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Related goal
                  </label>
                  <select
                    value={goalId}
                    onChange={(e) => setGoalId(e.target.value)}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  >
                    <option value="">None</option>
                    {data.goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Related project
                  </label>
                  <select
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  >
                    <option value="">None</option>
                    {data.projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[var(--muted)] mb-1">
                  Tags (comma separated)
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="architecture, finance, certification"
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[12px]"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[var(--muted)] mb-1">
                  Description / takeaways
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Why this resource is useful..."
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Progress done
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={progressCurrent}
                    onChange={(e) => setProgressCurrent(e.target.value)}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-[12px]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Total (optional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={progressTotal}
                    onChange={(e) => setProgressTotal(e.target.value)}
                    placeholder="e.g., 320"
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-[12px]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="pages / modules"
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-[12px]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Rating (1–5)
                  </label>
                  <select
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-1.5 text-[12px]"
                  >
                    <option value="">None</option>
                    <option value="5">5 ★</option>
                    <option value="4">4 ★</option>
                    <option value="3">3 ★</option>
                    <option value="2">2 ★</option>
                    <option value="1">1 ★</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[var(--muted)] mb-1">
                  Key takeaways (optional)
                </label>
                <textarea
                  rows={2}
                  value={keyTakeaways}
                  onChange={(e) => setKeyTakeaways(e.target.value)}
                  placeholder="Core lessons to apply to your goals..."
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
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
                  Save resource
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
