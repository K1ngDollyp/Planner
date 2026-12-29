-- Allow users to pick an optional secondary currency (e.g., NGN + USD)

alter table public.profiles
  add column if not exists secondary_currency text;
