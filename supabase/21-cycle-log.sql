-- Life Dashboard: update 21.
-- Full cycle tracking in the dashboard: flow, symptoms and a note for any day, plus days
-- imported from a Clue export. Paste into Supabase > SQL Editor > New query, then press Run.
-- Safe to run more than once. Needs update 20 first.

create table if not exists public.cycle_logs (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day         date not null,
  flow        text check (flow in ('spotting', 'light', 'medium', 'heavy')),
  symptoms    text[] not null default '{}',
  note        text not null default '',
  updated_at  timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.cycle_logs enable row level security;
drop policy if exists "own rows" on public.cycle_logs;
create policy "own rows" on public.cycle_logs
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Days brought in from a Clue export are kept like days you tapped in yourself.
alter table public.period_days drop constraint if exists period_days_source_check;
alter table public.period_days add constraint period_days_source_check check (source in ('manual', 'apple health', 'clue'));
