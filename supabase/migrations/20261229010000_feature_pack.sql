-- Phase 6 Feature Pack: Learning Tracker, AI Chat History, and Dual-Currency Rate

-- 1. Learning & Reading Tracker columns on resources
alter table public.resources
  add column if not exists progress_current integer not null default 0 check (progress_current >= 0),
  add column if not exists progress_total integer check (progress_total is null or progress_total >= 0),
  add column if not exists unit text,
  add column if not exists rating integer check (rating is null or rating between 1 and 5),
  add column if not exists key_takeaways text;

-- 2. Optional manual FX rate on profiles for combined dual-currency summary
alter table public.profiles
  add column if not exists fx_rate_to_primary numeric(16,6) check (fx_rate_to_primary is null or fx_rate_to_primary > 0);

-- 3. Persistent AI Assistant chat history
create table if not exists public.assistant_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  coaching_mode text not null default 'general',
  user_prompt text not null,
  provider_used text not null,
  verified_facts text not null,
  recommendations text not null,
  proposed_action jsonb,
  proposal_status text check (proposal_status is null or proposal_status in ('pending', 'applied', 'dismissed')),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_assistant_messages_user_created
  on public.assistant_messages (user_id, created_at desc);

alter table public.assistant_messages enable row level security;

drop policy if exists "assistant_messages_select_own" on public.assistant_messages;
create policy "assistant_messages_select_own" on public.assistant_messages
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "assistant_messages_insert_own" on public.assistant_messages;
create policy "assistant_messages_insert_own" on public.assistant_messages
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "assistant_messages_update_own" on public.assistant_messages;
create policy "assistant_messages_update_own" on public.assistant_messages
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "assistant_messages_delete_own" on public.assistant_messages;
create policy "assistant_messages_delete_own" on public.assistant_messages
  for delete to authenticated using ((select auth.uid()) = user_id);
