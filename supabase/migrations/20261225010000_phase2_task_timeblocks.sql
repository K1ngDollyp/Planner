-- Phase 2: Add time-blocking fields and reschedule history tracking to tasks

alter table public.tasks
  add column if not exists scheduled_start_time time,
  add column if not exists scheduled_end_time time,
  add column if not exists rescheduled_count integer not null default 0 check (rescheduled_count >= 0);

create index if not exists idx_tasks_user_due on public.tasks (user_id, due_date);
