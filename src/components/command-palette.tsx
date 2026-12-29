"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  LineChart,
  Plus,
  Repeat,
  Search,
  Settings,
  Sparkles,
  Target,
  Timer,
  Wallet,
  X,
} from "lucide-react";

type PaletteItem = {
  id: string;
  label: string;
  group: "Actions" | "Navigate";
  href: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
};

const PALETTE_ITEMS: PaletteItem[] = [
  { id: "act-goal", label: "New Goal", group: "Actions", href: "/goals?new=1", keywords: "create add ambition objective", icon: Plus },
  { id: "act-task", label: "Add Task", group: "Actions", href: "/planner?new=task", keywords: "create todo schedule plan", icon: Plus },
  { id: "act-habit", label: "Create Habit", group: "Actions", href: "/habits?new=1", keywords: "routine daily recurring", icon: Plus },
  { id: "act-project", label: "New Project", group: "Actions", href: "/projects?new=1", keywords: "initiative deliverable", icon: Plus },
  { id: "act-journal", label: "Write Daily Reflection", group: "Actions", href: "/journal?new=1", keywords: "note mood log", icon: Plus },
  { id: "act-focus", label: "Start Focus Timer", group: "Actions", href: "/focus", keywords: "pomodoro deep work", icon: Timer },
  { id: "act-ics", label: "Export Calendar (.ics)", group: "Actions", href: "/api/calendar/export", keywords: "download google apple calendar sync", icon: Calendar },
  { id: "nav-home", label: "Command Center", group: "Navigate", href: "/", keywords: "dashboard overview home", icon: LayoutDashboard },
  { id: "nav-goals", label: "Goals & Roadmaps", group: "Navigate", href: "/goals", keywords: "milestones timeline", icon: Target },
  { id: "nav-planner", label: "Tasks & Planner", group: "Navigate", href: "/planner", keywords: "daily weekly kanban calendar", icon: CheckSquare },
  { id: "nav-habits", label: "Habits & Routines", group: "Navigate", href: "/habits", keywords: "consistency streak", icon: Repeat },
  { id: "nav-projects", label: "Projects", group: "Navigate", href: "/projects", keywords: "kanban board", icon: FolderKanban },
  { id: "nav-focus", label: "Focus Sessions", group: "Navigate", href: "/focus", keywords: "timer pomodoro", icon: Timer },
  { id: "nav-journal", label: "Journal", group: "Navigate", href: "/journal", keywords: "reflection notes", icon: BookOpen },
  { id: "nav-reviews", label: "Weekly & Monthly Reviews", group: "Navigate", href: "/reviews", keywords: "retrospective report pdf", icon: Calendar },
  { id: "nav-analytics", label: "Performance Analytics", group: "Navigate", href: "/analytics", keywords: "charts radar balance", icon: LineChart },
  { id: "nav-finance", label: "Financial Targets", group: "Navigate", href: "/finance", keywords: "savings money currency ngn usd", icon: Wallet },
  { id: "nav-resources", label: "Resource Library", group: "Navigate", href: "/resources", keywords: "books courses reading tracker", icon: BookOpen },
  { id: "nav-vision", label: "Vision Board", group: "Navigate", href: "/vision", keywords: "aspirations images", icon: Sparkles },
  { id: "nav-assistant", label: "AI Productivity Assistant", group: "Navigate", href: "/assistant", keywords: "coach chat", icon: Sparkles },
  { id: "nav-settings", label: "Settings & Preferences", group: "Navigate", href: "/settings", keywords: "theme currency timezone export", icon: Settings },
];

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(id);
  }, [open]);

  const handleClose = () => {
    setQuery("");
    setActiveIndex(0);
    onClose();
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PALETTE_ITEMS;
    return PALETTE_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [query]);

  function handleSelect(item: PaletteItem) {
    handleClose();
    if (item.href.startsWith("/api/")) {
      window.location.href = item.href;
      return;
    }
    router.push(item.href);
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 backdrop-blur-xs pt-[12vh] px-4"
      onMouseDown={handleClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-[var(--line)] bg-[var(--panel)] shadow-2xl overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--line)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                handleClose();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter" && filtered[activeIndex]) {
                e.preventDefault();
                handleSelect(filtered[activeIndex]!);
              }
            }}
            placeholder="Jump to a module or run an action..."
            className="flex-1 bg-transparent text-[13px] text-[var(--text)] placeholder:text-[var(--dim)] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleClose}
            className="p-1 text-[var(--dim)] hover:text-[var(--text)] cursor-pointer"
            aria-label="Close command palette"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-[12px] text-[var(--muted)]">
              No matching commands found.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(item)}
                  className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-[12px] transition cursor-pointer ${
                    isSelected
                      ? "bg-[#8170d4]/20 text-[var(--text)]"
                      : "text-[var(--muted)] hover:bg-[var(--panel-2)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-3.5 w-3.5 text-[#b4a7ff]" />
                    <span>{item.label}</span>
                  </span>
                  <span className="flex items-center gap-2 text-[10px] text-[var(--dim)]">
                    <span>{item.group}</span>
                    {isSelected && <ArrowRight className="h-3 w-3 text-[#b4a7ff]" />}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--line)] px-4 py-2 text-[10px] text-[var(--dim)]">
          <span>↑↓ navigate · ↵ select · esc close</span>
          <span>⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
