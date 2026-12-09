-- Life Dashboard: update 20.
-- Cycle: one row per period day. Days arrive from Apple Health (Clue writes them there)
-- through an iPhone Shortcut, or are tapped in by hand. Paste into Supabase > SQL Editor >
-- New query, then press Run. Safe to run more than once.

create table if not exists public.period_days (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day         date not null,
  source      text not null default 'manual' check (source in ('manual', 'apple health')),
  created_at  timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.period_days enable row level security;
drop policy if exists "own rows" on public.period_days;
create policy "own rows" on public.period_days
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- The Shortcut sends every period day Health has from the last year, as text. Any date written
-- like 2026-12-09 is picked out. Health days in that range that weren't sent are removed, so a
-- day you delete in Clue goes here too. Days you tapped in by hand are never touched.
-- Uses the same private link code as steps.
create or replace function public.log_period(p_token text, p_days text)
returns text
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  uid uuid;
  today date := (now() at time zone 'Europe/London')::date;
  ds date[];
begin
  select user_id into uid from public.step_links where token = p_token and length(p_token) >= 32;
  if uid is null then raise exception 'Unknown link code. Make a new one in the app.'; end if;

  select coalesce(array_agg(distinct d), '{}') into ds
  from (
    select m[1]::date as d
    from regexp_matches(coalesce(p_days, ''), '(\d{4}-\d{2}-\d{2})', 'g') as m
  ) x
  where d between today - 400 and today + 1;

  if coalesce(array_length(ds, 1), 0) = 0 then
    return 'No period days found. Check the Shortcut can read Menstruation in Health, and that Clue writes to Health.';
  end if;

  delete from public.period_days
  where user_id = uid and source = 'apple health' and day >= today - 400 and not (day = any (ds));

  insert into public.period_days (user_id, day, source)
  select uid, d, 'apple health' from unnest(ds) as d
  on conflict (user_id, day) do nothing;

  return 'Saved ' || array_length(ds, 1) || ' period days';
end $$;

revoke all on function public.log_period(text, text) from public;
grant execute on function public.log_period(text, text) to anon, authenticated;
