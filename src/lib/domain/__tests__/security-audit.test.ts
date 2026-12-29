import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const MIGRATIONS_DIR = join(process.cwd(), "supabase", "migrations");
const allSql = readdirSync(MIGRATIONS_DIR)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(join(MIGRATIONS_DIR, f), "utf8"))
  .join("\n");

const REQUIRED_TABLES = [
  "profiles", "user_preferences", "life_categories", "annual_visions", "goals",
  "goal_metrics", "milestones", "projects", "tasks", "subtasks", "habits",
  "habit_logs", "focus_sessions", "journal_entries", "financial_goals",
  "financial_contributions", "resources", "weekly_reviews", "monthly_reviews",
  "notifications", "activity_logs", "vision_board_items",
];

const LOOP_RLS_TABLES = REQUIRED_TABLES.filter((t) => t !== "profiles");

describe("Security: Schema & Row Level Security static audit", () => {
  it("creates all 22 required tables with UUID primary keys", () => {
    for (const table of REQUIRED_TABLES) {
      assert.match(
        allSql,
        new RegExp(`create table if not exists public\\.${table}\\s*\\(`),
        `missing table ${table}`
      );
    }
    assert.ok(!/\bserial\b/i.test(allSql), "serial keys must not be used");
  });

  it("enables RLS and owner-scoped CRUD policies on every user table", () => {
    assert.match(allSql, /alter table public\.profiles enable row level security/);
    for (const op of ["select", "insert", "update", "delete"]) {
      assert.match(allSql, new RegExp(`profiles_${op}_own`));
    }
    const loopBlock = allSql.match(/foreach tbl in array array\[([\s\S]*?)\]\s*loop\s*execute format\('alter table public\.%I enable row level security/);
    assert.ok(loopBlock, "RLS loop block not found");
    for (const table of LOOP_RLS_TABLES) {
      assert.ok(loopBlock![1]!.includes(`'${table}'`), `RLS not applied to ${table}`);
    }
  });

  it("uses ownership predicates and WITH CHECK on updates", () => {
    assert.match(allSql, /for update to authenticated using \(\(select auth\.uid\(\)\) = user_id\) with check \(\(select auth\.uid\(\)\) = user_id\)/);
    assert.ok(!/auth\.role\(\)/.test(allSql), "deprecated auth.role() must not be used");
    assert.ok(!/user_metadata.*using/i.test(allSql), "user_metadata must not drive authorization");
  });

  it("hardens the SECURITY DEFINER signup trigger", () => {
    assert.match(allSql, /security definer\s+set search_path = ''/);
    assert.match(allSql, /revoke all on function public\.handle_new_user\(\) from public, anon, authenticated/);
  });

  it("keeps the vision-board bucket private and folder-scoped", () => {
    assert.match(allSql, /'vision-board',\s*'vision-board',\s*false/);
    for (const op of ["select", "insert", "update", "delete"]) {
      assert.match(allSql, new RegExp(`vision_board_storage_${op}_own`));
    }
    assert.match(allSql, /\(storage\.foldername\(name\)\)\[1\] = \(select auth\.uid\(\)\)::text/);
  });
});

describe("Security: Source code static audit", () => {
  const srcRoot = join(process.cwd(), "src");
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(entry.name)) files.push(p);
    }
  };
  walk(srcRoot);

  it("never exposes secret keys through NEXT_PUBLIC variables", () => {
    for (const f of files) {
      const code = readFileSync(f, "utf8");
      assert.ok(!/NEXT_PUBLIC_[A-Z_]*(SECRET|SERVICE_ROLE|AI_API)/.test(code), `secret exposed in ${f}`);
    }
  });

  it("only references service-role / AI keys from server-only modules", () => {
    for (const f of files) {
      const code = readFileSync(f, "utf8");
      if (/process\.env\.(SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY|AI_API_KEY|CRON_SECRET)/.test(code)) {
        const isServer =
          code.includes('"use server"') ||
          code.includes('import "server-only"') ||
          /[\\/]app[\\/]api[\\/]/.test(f);
        assert.ok(isServer, `secret referenced from non-server module: ${f}`);
      }
    }
  });

  it("scopes every server-action mutation to the authenticated user", () => {
    for (const f of files.filter((p) => /[\\/]lib[\\/]actions[\\/]/.test(p))) {
      const code = readFileSync(f, "utf8");
      const updates = code.match(/\.(update|delete)\([^)]*\)[\s\S]{0,200}?;/g) ?? [];
      for (const stmt of updates) {
        if (stmt.includes(".storage")) continue;
        assert.ok(/user_id|"id", user\.id/.test(stmt), `unscoped mutation in ${f}: ${stmt.slice(0, 80)}`);
      }
    }
  });
});
