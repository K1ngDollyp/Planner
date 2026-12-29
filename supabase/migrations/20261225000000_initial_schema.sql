-- 2027 OS Initial Schema
-- Strict ownership via user_id, UUID primary keys, RLS enabled on every table.

create extension if not exists "pgcrypto";

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  avatar_url text,
  timezone text not null default 'Africa/Lagos',
  currency text not null default 'NGN',
  week_start integer not null default 1 check (week_start between 0 and 6),
  work_start_time time default '08:00',
  work_end_time time default '17:00',
  onboarding_completed boolean not null default false,
  onboarding_step integer not null default 1 check (onboarding_step between 1 and 8),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2. user_preferences
create table if not exists public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  theme text not null default 'dark' check (theme in ('dark', 'light', 'system')),
  dashboard_layout jsonb not null default '[]'::jsonb,
  notifications_enabled boolean not null default true,
  deadline_reminders boolean not null default true,
  habit_reminders boolean not null default true,
  review_reminders boolean not null default true,
  streak_display_enabled boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 3. life_categories
create table if not exists public.life_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  description text,
  color text not null default '#a99aff',
  icon text,
  sort_order integer not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 4. annual_visions
create table if not exists public.annual_visions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  year integer not null default 2027,
  vision_statement text,
  top_priorities jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, year)
);

-- 5. goals
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid references public.life_categories (id) on delete set null,
  title text not null,
  description text,
  motivation text,
  desired_outcome text,
  success_criteria text,
  goal_type text not null default 'milestone' check (goal_type in ('binary', 'numeric', 'percentage', 'milestone')),
  priority text not null default 'medium' check (priority in ('critical', 'high', 'medium', 'low')),
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'on_track', 'needs_attention', 'at_risk', 'completed', 'paused')),
  start_date date,
  target_date date,
  target_value numeric(14,2),
  current_value numeric(14,2) default 0,
  unit text,
  progress numeric(5,2) not null default 0 check (progress >= 0 and progress <= 100),
  notes text,
  is_archived boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 6. goal_metrics
create table if not exists public.goal_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  recorded_value numeric(14,2) not null,
  note text,
  recorded_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now())
);

-- 7. milestones
create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  title text not null,
  description text,
  period_type text not null default 'quarter' check (period_type in ('quarter', 'month', 'custom')),
  quarter integer check (quarter between 1 and 4),
  month integer check (month between 1 and 12),
  start_date date,
  target_date date,
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'completed', 'paused')),
  completion_criteria text,
  notes text,
  sort_order integer not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 8. projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  name text not null,
  description text,
  priority text not null default 'medium' check (priority in ('critical', 'high', 'medium', 'low')),
  status text not null default 'active' check (status in ('planning', 'active', 'on_hold', 'completed', 'archived')),
  start_date date,
  deadline date,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 9. tasks
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  milestone_id uuid references public.milestones (id) on delete set null,
  title text not null,
  description text,
  priority text not null default 'medium' check (priority in ('critical', 'high', 'medium', 'low')),
  status text not null default 'todo' check (status in ('backlog', 'todo', 'in_progress', 'completed', 'cancelled')),
  due_date date,
  scheduled_date date,
  estimated_minutes integer check (estimated_minutes is null or estimated_minutes >= 0),
  actual_minutes integer check (actual_minutes is null or actual_minutes >= 0),
  tags text[] not null default '{}',
  notes text,
  recurrence_rule text,
  is_top_priority boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 10. subtasks
create table if not exists public.subtasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  title text not null,
  is_completed boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 11. habits
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid references public.life_categories (id) on delete set null,
  goal_id uuid references public.goals (id) on delete set null,
  name text not null,
  description text,
  frequency_type text not null default 'daily' check (frequency_type in ('daily', 'weekdays', 'weekly', 'custom')),
  target_frequency integer not null default 1 check (target_frequency > 0),
  days_of_week integer[] not null default '{}',
  start_date date not null default current_date,
  reminder_time time,
  is_paused boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 12. habit_logs
create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,
  log_date date not null,
  completed boolean not null default true,
  note text,
  created_at timestamptz not null default timezone('utc', now()),
  unique (habit_id, log_date)
);

-- 13. focus_sessions
create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  task_id uuid references public.tasks (id) on delete set null,
  mode text not null default 'pomodoro' check (mode in ('pomodoro', 'custom', 'short_break', 'long_break')),
  planned_minutes integer not null check (planned_minutes > 0),
  actual_minutes integer not null default 0 check (actual_minutes >= 0),
  status text not null default 'completed' check (status in ('active', 'completed', 'cancelled')),
  started_at timestamptz not null default timezone('utc', now()),
  ended_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

-- 14. journal_entries
create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  entry_type text not null default 'daily' check (entry_type in ('daily', 'weekly', 'monthly', 'freeform')),
  title text not null,
  content jsonb not null default '{}'::jsonb,
  entry_date date not null default current_date,
  mood text,
  tags text[] not null default '{}',
  related_goal_ids uuid[] not null default '{}',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 15. financial_goals
create table if not exists public.financial_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  title text not null,
  target_type text not null default 'savings' check (target_type in ('savings', 'income', 'expense')),
  target_amount numeric(16,2) not null check (target_amount >= 0),
  current_amount numeric(16,2) not null default 0 check (current_amount >= 0),
  currency text not null default 'NGN',
  target_date date,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 16. financial_contributions
create table if not exists public.financial_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  financial_goal_id uuid not null references public.financial_goals (id) on delete cascade,
  amount numeric(16,2) not null,
  contribution_date date not null default current_date,
  note text,
  created_at timestamptz not null default timezone('utc', now())
);

-- 17. resources
create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  title text not null,
  description text,
  url text,
  resource_type text not null default 'article' check (resource_type in ('article', 'book', 'course', 'video', 'documentation', 'website', 'note')),
  tags text[] not null default '{}',
  status text not null default 'saved' check (status in ('saved', 'in_progress', 'completed')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 18. weekly_reviews
create table if not exists public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  week_start_date date not null,
  summary jsonb not null default '{}'::jsonb,
  achievements text,
  challenges text,
  lessons text,
  next_week_priorities text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, week_start_date)
);

-- 19. monthly_reviews
create table if not exists public.monthly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  year integer not null,
  month integer not null check (month between 1 and 12),
  summary jsonb not null default '{}'::jsonb,
  achievements text,
  improvements text,
  goals_to_reconsider text,
  next_month_priorities text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, year, month)
);

-- 20. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  message text,
  notification_type text not null default 'reminder',
  entity_type text,
  entity_id uuid,
  is_read boolean not null default false,
  scheduled_for timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

-- 21. activity_logs
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

-- 22. vision_board_items
create table if not exists public.vision_board_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid references public.life_categories (id) on delete set null,
  title text not null,
  statement text,
  image_path text,
  item_type text not null default 'statement' check (item_type in ('image', 'statement', 'milestone', 'note')),
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Indexes for common user-scoped queries
create index if not exists idx_goals_user_status on public.goals (user_id, status);
create index if not exists idx_milestones_goal on public.milestones (goal_id, sort_order);
create index if not exists idx_tasks_user_scheduled on public.tasks (user_id, scheduled_date);
create index if not exists idx_tasks_user_status on public.tasks (user_id, status);
create index if not exists idx_habits_user on public.habits (user_id, is_archived);
create index if not exists idx_habit_logs_user_date on public.habit_logs (user_id, log_date);
create index if not exists idx_focus_sessions_user_started on public.focus_sessions (user_id, started_at);
create index if not exists idx_journal_entries_user_date on public.journal_entries (user_id, entry_date);
create index if not exists idx_activity_logs_user_created on public.activity_logs (user_id, created_at desc);

-- Updated-at triggers
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles', 'user_preferences', 'life_categories', 'annual_visions',
    'goals', 'milestones', 'projects', 'tasks', 'subtasks', 'habits',
    'journal_entries', 'financial_goals', 'resources', 'weekly_reviews',
    'monthly_reviews', 'vision_board_items'
  ]
  loop
    execute format(
      'drop trigger if exists set_updated_at on public.%I; create trigger set_updated_at before update on public.%I for each row execute function public.handle_updated_at();',
      tbl, tbl
    );
  end loop;
end $$;

-- Row Level Security
alter table public.profiles enable row level security;
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles for delete to authenticated using ((select auth.uid()) = id);

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'user_preferences', 'life_categories', 'annual_visions', 'goals',
    'goal_metrics', 'milestones', 'projects', 'tasks', 'subtasks',
    'habits', 'habit_logs', 'focus_sessions', 'journal_entries',
    'financial_goals', 'financial_contributions', 'resources',
    'weekly_reviews', 'monthly_reviews', 'notifications', 'activity_logs',
    'vision_board_items'
  ]
  loop
    execute format('alter table public.%I enable row level security;', tbl);
    execute format('drop policy if exists "%s_select_own" on public.%I;', tbl, tbl);
    execute format('create policy "%s_select_own" on public.%I for select to authenticated using ((select auth.uid()) = user_id);', tbl, tbl);
    execute format('drop policy if exists "%s_insert_own" on public.%I;', tbl, tbl);
    execute format('create policy "%s_insert_own" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id);', tbl, tbl);
    execute format('drop policy if exists "%s_update_own" on public.%I;', tbl, tbl);
    execute format('create policy "%s_update_own" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);', tbl, tbl);
    execute format('drop policy if exists "%s_delete_own" on public.%I;', tbl, tbl);
    execute format('create policy "%s_delete_own" on public.%I for delete to authenticated using ((select auth.uid()) = user_id);', tbl, tbl);
  end loop;
end $$;

-- Auto-provision profile and preferences on signup (hardened SECURITY DEFINER trigger)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, timezone, currency)
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', '')), ''),
    'Africa/Lagos',
    'NGN'
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Vision board private storage bucket & RLS policies (upsert requires SELECT + INSERT + UPDATE)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vision-board',
  'vision-board',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

drop policy if exists "vision_board_storage_select_own" on storage.objects;
create policy "vision_board_storage_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'vision-board'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "vision_board_storage_insert_own" on storage.objects;
create policy "vision_board_storage_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'vision-board'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "vision_board_storage_update_own" on storage.objects;
create policy "vision_board_storage_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'vision-board'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'vision-board'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "vision_board_storage_delete_own" on storage.objects;
create policy "vision_board_storage_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'vision-board'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
