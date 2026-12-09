-- Life Dashboard: update 22.
-- Period reminders, sent as a notification at your morning debrief time: a few days before the
-- next period is due, on the day, and if it's 3 days late. Uses the same notifications as the
-- debrief (update 14). Paste into Supabase > SQL Editor > New query, then press Run.
-- Safe to run more than once. Needs updates 14, 20 and 21.

alter table public.push_subscriptions add column if not exists cycle_on boolean not null default true;
alter table public.push_subscriptions add column if not exists cycle_days_before smallint not null default 2 check (cycle_days_before between 1 and 7);
alter table public.push_subscriptions add column if not exists cycle_last_sent date;

-- The same estimate the app shows: a day starts a new period only 14+ days after the last one
-- started, and the cycle length is the middle value of the last 6 cycles of 18-50 days (else 28).
create or replace function public.cycle_next(p_user uuid)
returns table (last_start date, cycle_len int, next_start date)
language plpgsql security definer set search_path = public stable as $$
declare
  r record; cur_start date; starts date[] := '{}'; gaps int[] := '{}'; i int;
begin
  for r in select day from period_days where user_id = p_user order by day loop
    if cur_start is null or r.day - cur_start >= 14 then starts := starts || r.day; cur_start := r.day; end if;
  end loop;
  if coalesce(array_length(starts, 1), 0) = 0 then return; end if;
  for i in 2 .. array_length(starts, 1) loop
    if starts[i] - starts[i - 1] between 18 and 50 then gaps := gaps || (starts[i] - starts[i - 1]); end if;
  end loop;
  last_start := starts[array_length(starts, 1)];
  select coalesce(round((percentile_cont(0.5) within group (order by g))::numeric)::int, 28) into cycle_len
  from (select g from unnest(gaps) with ordinality as t(g, n) order by n desc limit 6) x;
  next_start := last_start + cycle_len;
  return next;
end $$;
revoke all on function public.cycle_next(uuid) from public, anon, authenticated;

create or replace function public.cycle_due(p_secret text)
returns table (endpoint text, p256dh text, auth text, title text, body text, vapid_public text, vapid_private text)
language plpgsql security definer set search_path = public as $$
declare
  s record; c record; today date; msg_title text; msg_body text;
begin
  if p_secret is null or p_secret is distinct from (select value from public.app_secrets where key = 'cron') then
    raise exception 'Not allowed';
  end if;
  for s in select * from public.push_subscriptions ps
    where ps.cycle_on
      and (now() at time zone ps.tz)::time >= ps.debrief_time
      and (now() at time zone ps.tz)::time < ps.debrief_time + interval '3 hours'
      and (ps.cycle_last_sent is null or ps.cycle_last_sent < (now() at time zone ps.tz)::date)
  loop
    today := (now() at time zone s.tz)::date;
    select * into c from public.cycle_next(s.user_id);
    msg_title := null;
    if c.next_start is not null and today - c.last_start > 10 then
      if today = c.next_start - s.cycle_days_before then
        msg_title := '🌙 Period in about ' || s.cycle_days_before || ' day' || case when s.cycle_days_before = 1 then '' else 's' end;
        msg_body := 'Expected around ' || to_char(c.next_start, 'Dy FMDD Mon') || '. Pads in your bag, and go easy on the plans.';
      elsif today = c.next_start then
        msg_title := '🌙 Period could start today';
        msg_body := 'Tap 🩸 Period today on your dashboard when it does.';
      elsif today = c.next_start + 3 then
        msg_title := '🌙 Period is 3 days later than usual';
        msg_body := 'Cycles shift with stress, travel and sleep. If it has started, log it so predictions stay right.';
      end if;
    end if;
    if msg_title is not null then
      update public.push_subscriptions set cycle_last_sent = today where id = s.id;
      endpoint := s.endpoint; p256dh := s.p256dh; auth := s.auth; title := msg_title; body := msg_body;
      vapid_public := (select value from public.app_secrets where key = 'vapid_public');
      vapid_private := (select value from public.app_secrets where key = 'vapid_private');
      return next;
    end if;
  end loop;
end $$;
revoke all on function public.cycle_due(text) from public;
grant execute on function public.cycle_due(text) to anon, authenticated;
