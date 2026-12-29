# 2027 OS

> **Plan with intention. Execute with discipline. Measure your growth.**

2027 OS is a personal goal management, productivity, and life execution platform built with Next.js (App Router, TypeScript strict), Tailwind CSS, Supabase (PostgreSQL, Auth, Row Level Security, Storage), Recharts, React Hook Form, and Zod.

## Modules

- **Command Center (`/`)** — Annual progress ring, active/at-risk goals, today's priorities, upcoming milestones, habit consistency summary, quick-action menu, and customizable widget ordering/visibility.
- **Goals & Roadmaps (`/goals`)** — Binary, numeric, percentage, and milestone-based goals with automatic progress calculation (no double-counting), inline category creation, metric check-ins, and Cards, List, Category, and Q1–Q4 Roadmap views.
- **Tasks & Planner (`/planner`)** — Daily Planner (Top 3 priorities, hourly time-blocking, drag-and-drop, move unfinished tasks with history, habit checklist, synced daily notes), Weekly Planner, Task List (filters, search, sorting, bulk actions), Kanban Board, and Monthly Calendar.
- **Habits (`/habits`)** — Daily, weekday, weekly-target, and custom recurring habits with Weekly Grid, Daily Checklist, Monthly Calendar, 30-day rolling consistency %, trend delta, and optional streak display.
- **Projects (`/projects`)** — Goal-linked or standalone projects with Kanban/List views, inline task creation, parent goal milestones, and attached resources.
- **Focus Sessions (`/focus`)** — Persistent cross-navigation Pomodoro, break, and custom focus timer with topbar mini-timer pill, task/project/goal attribution, and focus analytics.
- **Journal (`/journal`)** — Private Daily, Weekly, Monthly, and Freeform reflection templates with mood, tags, and goal linking.
- **Reviews (`/reviews`)** — Weekly & Monthly Review Engine with computed summaries, review history, and live goal/milestone calibration.
- **Analytics (`/analytics`)** — Recharts dashboards derived strictly from real database records, separating completed vs. planned work, with date-range filters and a 90-day habit heatmap.
- **Financial Targets (`/finance`)** — Lightweight savings, income, and planned-expense tracking (`NGN` default) with contribution history and milestone checkpoints.
- **Resource Library (`/resources`)** — Curated articles, books, courses, videos, documentation, websites, and notes linked to goals/projects.
- **Vision Board (`/vision`)** — Personal statements, milestones, notes, and private images stored in the `vision-board` Supabase Storage bucket with signed URLs.
- **AI Assistant (`/assistant`)** — Provider-independent server-side adapter (`openai`, `anthropic`, `gemini`) grounded strictly in verified user records, with graceful local fallback and explicit confirmation before modifying data.
- **Settings (`/settings`)** — Profile, theme (dark/light/system), timezone (`Africa/Lagos` default), currency (`NGN` default), working hours, notifications, portable JSON data export (`/api/account/export`), and permanent account deletion.

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your Supabase credentials:
   ```bash
   cp .env.example .env.local
   ```
   Required for live persistence:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

   Optional server-only variables:
   - `CRON_SECRET` and `SUPABASE_SECRET_KEY` — for scheduled reminders via `/api/notifications/cron` (`vercel.json`) and permanent `auth.users` deletion.
   - `AI_PROVIDER` (`openai` | `anthropic` | `gemini`), `AI_API_KEY`, and `AI_MODEL` — to enable live LLM synthesis in `/assistant`.

3. **Apply database migrations:**
   Run the SQL files in `supabase/migrations/` in order against your Supabase PostgreSQL database:
   - `20261225000000_initial_schema.sql` (22 tables, indexes, triggers, RLS policies, and private `vision-board` storage bucket)
   - `20261225010000_phase2_task_timeblocks.sql` (task time-blocking and reschedule history fields)

4. **Run locally:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Verification

```bash
npm test          # Domain logic & static security/RLS audit tests
npx tsc --noEmit  # Strict TypeScript check
npm run lint      # ESLint
npm run build     # Next.js production build
```

## Deployment

Deploy to **Vercel** and connect your **Supabase** project. Add the environment variables from `.env.example` to Vercel Project Settings. The included `vercel.json` schedules daily reminder evaluation at `07:00 UTC` via `/api/notifications/cron`.
