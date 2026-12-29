"use client";

import { useMemo, useState, useTransition } from "react";
import { ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  deleteVisionItemAction,
  upsertVisionItemAction,
} from "@/lib/actions/resources-vision";
import type { VisionWorkspaceData } from "@/lib/data/resources-vision";
import type { VisionBoardItemType } from "@/types/database";

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

export function VisionWorkspace({ data }: { data: VisionWorkspaceData }) {
  const [isPending, startTransition] = useTransition();
  const [categoryFilter, setCategoryFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [itemType, setItemType] = useState<VisionBoardItemType>("statement");
  const [title, setTitle] = useState("");
  const [statement, setStatement] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categoryMap = useMemo(() => {
    const m = new Map<string, { name: string; color: string }>();
    for (const c of data.categories) {
      m.set(c.id, { name: c.name, color: c.color });
    }
    return m;
  }, [data.categories]);

  const filteredItems = useMemo(
    () =>
      data.items.filter((i) =>
        categoryFilter === "all" ? true : i.category_id === categoryFilter
      ),
    [data.items, categoryFilter]
  );

  function openNew(type: VisionBoardItemType = "statement") {
    setItemType(type);
    setTitle("");
    setStatement("");
    setCategoryId("");
    setSelectedFile(null);
    setError(null);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    let uploadedPath: string | null = null;

    if (itemType === "image") {
      if (!selectedFile) {
        setError("Choose an image file to upload.");
        return;
      }
      if (!ALLOWED_IMAGE_TYPES.includes(selectedFile.type)) {
        setError("Supported formats: JPEG, PNG, WebP, GIF.");
        return;
      }
      if (selectedFile.size > 5 * 1024 * 1024) {
        setError("Image must be 5 MB or smaller.");
        return;
      }
      if (!data.isSupabaseConfigured || !data.userId) {
        setError("Sign in with Supabase configured to upload images to Storage.");
        return;
      }

      setUploading(true);
      try {
        const supabase = createClient();
        const ext = selectedFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const safeExt = ["jpg", "jpeg", "png", "webp", "gif"].includes(ext)
          ? ext
          : "jpg";
        const objectPath = `${data.userId}/${crypto.randomUUID()}.${safeExt}`;

        const { error: uploadErr } = await supabase.storage
          .from("vision-board")
          .upload(objectPath, selectedFile, {
            cacheControl: "3600",
            upsert: false,
            contentType: selectedFile.type,
          });

        if (uploadErr) {
          setUploading(false);
          setError("Unable to upload image to Supabase Storage.");
          return;
        }
        uploadedPath = objectPath;
      } catch {
        setUploading(false);
        setError("Storage upload failed. Verify your Supabase configuration.");
        return;
      }
      setUploading(false);
    }

    startTransition(async () => {
      const res = await upsertVisionItemAction({
        categoryId: categoryId || null,
        title,
        statement,
        imagePath: uploadedPath,
        itemType,
      });

      if (!res.ok) {
        setError(res.error ?? "Unable to save vision board item.");
        return;
      }
      setModalOpen(false);
    });
  }

  return (
    <div className="content section-content">
      <div className="section-page-heading">
        <div>
          <div className="eyebrow">
            <span className="spark">✳</span>2027 ASPIRATIONS
          </div>
          <h1>
            Vision <span>board.</span>
          </h1>
          <p className="welcome-sub">
            {data.visionStatement
              ? data.visionStatement
              : "Anchor your year visually with personal statements, defining milestones, motivational notes, and private images."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => openNew("statement")}
          className="setup-button cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> Add aspiration
        </button>
      </div>

      {/* Quick Type Launchers */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
        {(
          [
            { type: "image", label: "+ Upload Image", sub: "Supabase Storage" },
            {
              type: "statement",
              label: "+ Personal Statement",
              sub: "Identity & direction",
            },
            {
              type: "milestone",
              label: "+ Defining Milestone",
              sub: "2027 landmark moment",
            },
            {
              type: "note",
              label: "+ Motivational Note",
              sub: "Principle to live by",
            },
          ] as const
        ).map((card) => (
          <button
            key={card.type}
            type="button"
            onClick={() => openNew(card.type)}
            className="text-left rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3.5 hover:border-[#8976da]/60 transition cursor-pointer"
          >
            <div className="text-[12px] font-medium">{card.label}</div>
            <div className="text-[10px] text-[var(--muted)] mt-0.5">
              {card.sub}
            </div>
          </button>
        ))}
      </div>

      {/* Category Filter */}
      {data.categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--line)] pb-3 mb-5">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`rounded-md px-3 py-1.5 text-[11px] font-medium cursor-pointer ${
              categoryFilter === "all"
                ? "bg-[#8170d4]/20 text-[#c5baff] border border-[#8976da]/50"
                : "text-[var(--muted)]"
            }`}
          >
            All categories
          </button>
          {data.categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-medium cursor-pointer ${
                categoryFilter === cat.id
                  ? "bg-[#8170d4]/20 text-[#c5baff] border border-[#8976da]/50"
                  : "text-[var(--muted)]"
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: cat.color }}
              />
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {filteredItems.length === 0 ? (
        <section className="section-empty surface">
          <div className="section-empty-icon">✦</div>
          <h2>A quiet canvas for your 2027 vision.</h2>
          <p>
            Add images, personal statements, defining milestones, and notes organized by life category.
          </p>
        </section>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => {
            const cat = item.category_id
              ? categoryMap.get(item.category_id)
              : undefined;

            return (
              <article
                key={item.id}
                className="rounded-xl border border-[var(--line)] bg-[var(--panel)] overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {item.item_type === "image" && item.signed_image_url && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.signed_image_url}
                      alt={item.title}
                      className="w-full h-48 object-cover border-b border-[var(--line)]"
                    />
                  )}

                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="rounded bg-[#8170d4]/20 px-2 py-0.5 uppercase font-semibold tracking-wider text-[#c5baff]">
                        {item.item_type}
                      </span>
                      {cat && (
                        <span className="inline-flex items-center gap-1 text-[var(--muted)]">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: cat.color }}
                          />
                          {cat.name}
                        </span>
                      )}
                    </div>

                    <h3 className="text-[15px] font-medium m-0">{item.title}</h3>

                    {item.statement && (
                      <p className="text-[12px] text-[var(--muted)] leading-relaxed m-0">
                        {item.statement}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-4 py-2.5 border-t border-[var(--line)] flex justify-end">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await deleteVisionItemAction(item.id);
                      })
                    }
                    aria-label="Delete aspiration"
                    className="text-[var(--dim)] hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-xl border border-[var(--line)] bg-[var(--panel)] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[18px] font-medium">
                Add to 2027 Vision Board
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[var(--muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              {error && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-200">
                  {error}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Aspiration type
                  </label>
                  <select
                    value={itemType}
                    onChange={(e) =>
                      setItemType(e.target.value as VisionBoardItemType)
                    }
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  >
                    <option value="statement">Personal statement</option>
                    <option value="image">Image upload</option>
                    <option value="milestone">Defining milestone</option>
                    <option value="note">Motivational note</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Life category
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2 text-[12px]"
                  >
                    <option value="">Uncategorized</option>
                    {data.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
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
                  placeholder="Headline for this aspiration..."
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[13px]"
                />
              </div>

              {itemType === "image" && (
                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">
                    Image file (JPEG, PNG, WebP, GIF — max 5 MB) *
                  </label>
                  <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--line)] bg-[var(--bg)] p-4 text-[12px] text-[var(--muted)] hover:border-[#8976da] cursor-pointer">
                    <ImagePlus className="h-4 w-4 text-[#b4a7ff]" />
                    <span>
                      {selectedFile
                        ? selectedFile.name
                        : "Select image to upload to private storage"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) =>
                        setSelectedFile(e.target.files?.[0] ?? null)
                      }
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              <div>
                <label className="block text-[11px] text-[var(--muted)] mb-1">
                  {itemType === "image"
                    ? "Caption / reflection (optional)"
                    : "Statement / description"}
                </label>
                <textarea
                  rows={3}
                  value={statement}
                  onChange={(e) => setStatement(e.target.value)}
                  placeholder="Write what this represents for your 2027..."
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-[12px]"
                />
              </div>

              <div className="pt-3 border-t border-[var(--line)] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[var(--line)] px-4 py-2 text-[12px] text-[var(--muted)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending || uploading}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#8976da] bg-[#8170d4] px-4 py-2 text-[12px] font-medium text-white cursor-pointer"
                >
                  {(isPending || uploading) && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Save to board
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
