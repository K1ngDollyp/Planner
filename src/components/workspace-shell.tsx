"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LogOut, Menu, Search, X } from "lucide-react";
import { TopbarControls } from "@/components/quick-action-menu";
import { CommandPalette } from "@/components/command-palette";
import { signOutAction } from "@/lib/actions/auth";

export type NavSectionItem = {
  key: string;
  icon: string;
  label: string;
  shortLabel?: string;
  href: string;
  group: "EXECUTION" | "GROWTH & INSIGHTS";
};

export const WORKSPACE_SECTIONS: NavSectionItem[] = [
  { key: "home", icon: "◫", label: "Command center", shortLabel: "Home", href: "/", group: "EXECUTION" },
  { key: "goals", icon: "◎", label: "Goals & roadmaps", shortLabel: "Goals", href: "/goals", group: "EXECUTION" },
  { key: "planner", icon: "▤", label: "Tasks & planner", shortLabel: "Plan", href: "/planner", group: "EXECUTION" },
  { key: "habits", icon: "↻", label: "Habits", shortLabel: "Habits", href: "/habits", group: "EXECUTION" },
  { key: "projects", icon: "⊞", label: "Projects", href: "/projects", group: "EXECUTION" },
  { key: "focus", icon: "◷", label: "Focus timer", href: "/focus", group: "EXECUTION" },
  { key: "journal", icon: "✎", label: "Journal", href: "/journal", group: "GROWTH & INSIGHTS" },
  { key: "reviews", icon: "◈", label: "Reviews", href: "/reviews", group: "GROWTH & INSIGHTS" },
  { key: "analytics", icon: "◩", label: "Analytics", href: "/analytics", group: "GROWTH & INSIGHTS" },
  { key: "finance", icon: "¤", label: "Financial goals", href: "/finance", group: "GROWTH & INSIGHTS" },
  { key: "resources", icon: "❐", label: "Resource library", href: "/resources", group: "GROWTH & INSIGHTS" },
  { key: "vision", icon: "✦", label: "Vision board", href: "/vision", group: "GROWTH & INSIGHTS" },
  { key: "assistant", icon: "✳", label: "AI assistant", href: "/assistant", group: "GROWTH & INSIGHTS" },
];

type WorkspaceShellProps = {
  active: string;
  userDisplayName?: string | null;
  userSubtitle?: string;
  isAuthenticated?: boolean;
  children: React.ReactNode;
};

export function WorkspaceShell({
  active,
  userDisplayName,
  userSubtitle = "Personal workspace",
  isAuthenticated = false,
  children,
}: WorkspaceShellProps) {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const executionItems = WORKSPACE_SECTIONS.filter((s) => s.group === "EXECUTION");
  const growthItems = WORKSPACE_SECTIONS.filter((s) => s.group === "GROWTH & INSIGHTS");
  const activeLabel =
    WORKSPACE_SECTIONS.find((item) => item.key === active)?.label ??
    (active === "onboarding" ? "Onboarding" : "Settings");

  const displayName = userDisplayName?.trim() || "Your profile";
  const avatarInitial = displayName.charAt(0).toUpperCase();

  return (
    <main className="app-shell">
      <aside className="sidebar overflow-y-auto">
        <Link className="brand" href="/" aria-label="2027 OS home">
          <span className="brand-mark">
            <span />
          </span>
          <span>
            2027 <b>OS</b>
          </span>
        </Link>

        <div className="workspace-picker">
          <span className="workspace-dot" />
          <span className="workspace-name">My workspace</span>
          <span className="workspace-year">2027</span>
        </div>

        <div className="nav-label">EXECUTION</div>
        <nav className="main-nav mb-4" aria-label="Execution navigation">
          {executionItems.map((item) => (
            <Link
              key={item.key}
              className={`nav-item ${active === item.key ? "active" : ""}`}
              href={item.href}
              aria-current={active === item.key ? "page" : undefined}
            >
              <span className="nav-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span>{item.label}</span>
              {active === item.key && <span className="nav-indicator" />}
            </Link>
          ))}
        </nav>

        <div className="nav-label">GROWTH & INSIGHTS</div>
        <nav className="main-nav" aria-label="Growth and insights navigation">
          {growthItems.map((item) => (
            <Link
              key={item.key}
              className={`nav-item ${active === item.key ? "active" : ""}`}
              href={item.href}
              aria-current={active === item.key ? "page" : undefined}
            >
              <span className="nav-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span>{item.label}</span>
              {active === item.key && <span className="nav-indicator" />}
            </Link>
          ))}
        </nav>

        <div className="sidebar-spacer" />

        <Link
          className={`settings-link ${active === "settings" ? "text-[var(--text)] font-medium" : ""}`}
          href="/settings"
        >
          <span className="nav-icon">⚙</span> Settings
        </Link>

        <div className="profile-row">
          <div className="avatar">{avatarInitial}</div>
          <div className="profile-text min-w-0">
            <strong className="truncate">{displayName}</strong>
            <span className="truncate">{userSubtitle}</span>
          </div>
          {isAuthenticated ? (
            <form action={signOutAction}>
              <button
                type="submit"
                title="Sign out"
                aria-label="Sign out"
                className="p-1.5 rounded-md text-[var(--dim)] hover:text-[var(--text)] transition cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </form>
          ) : (
            <Link
              href="/login"
              className="text-[10px] font-medium text-[#b4a7ff] hover:underline"
            >
              Sign in
            </Link>
          )}
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">
            <Link href="/">Workspace</Link>
            <span>/</span>
            <strong>{activeLabel}</strong>
          </div>
          <div className="topbar-actions">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 rounded-md border border-[var(--line)] bg-[var(--panel)] px-2 sm:px-2.5 py-1 text-[11px] text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
              aria-label="Open command palette"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden sm:inline rounded bg-[var(--bg)] px-1 py-0.5 text-[9px] text-[var(--dim)]">
                ⌘K
              </kbd>
            </button>
            <TopbarControls />
          </div>
        </header>

        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

        {children}

        <nav className="mobile-nav" aria-label="Mobile navigation">
          {WORKSPACE_SECTIONS.slice(0, 4).map((item) => (
            <Link
              key={item.key}
              className={active === item.key ? "mobile-active" : ""}
              href={item.href}
            >
              <span>{item.icon}</span>
              {item.shortLabel ?? item.label}
            </Link>
          ))}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="min-w-[55px] flex flex-col items-center justify-center gap-1 text-[8px] text-[#77757e] cursor-pointer"
            aria-label="Open all modules"
          >
            <Menu className="h-4 w-4" />
            More
          </button>
        </nav>

        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end md:hidden">
            <div className="w-72 max-w-[85vw] h-full bg-[var(--sidebar)] border-l border-[var(--line)] p-5 flex flex-col overflow-y-auto">
              <div className="flex items-center justify-between mb-5">
                <span className="text-[13px] font-semibold">All Modules</span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-1 rounded-md text-[var(--muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-1">
                {WORKSPACE_SECTIONS.map((item) => (
                  <Link
                    key={item.key}
                    href={item.href}
                    onClick={() => setMobileDrawerOpen(false)}
                    className={`nav-item ${active === item.key ? "active" : ""}`}
                  >
                    <span className="nav-icon">{item.icon}</span>
                    <span>{item.label}</span>
                  </Link>
                ))}
                <Link
                  href="/settings"
                  onClick={() => setMobileDrawerOpen(false)}
                  className={`nav-item mt-2 border-t border-[var(--line)] pt-2 ${
                    active === "settings" ? "active" : ""
                  }`}
                >
                  <span className="nav-icon">⚙</span>
                  <span>Settings</span>
                </Link>
              </div>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
