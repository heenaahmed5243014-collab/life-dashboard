-- Life Dashboard: update 23.
-- Connect more than one Outlook mailbox to the Email card (each address is kept separately).
-- Paste into Supabase > SQL Editor > New query, then press Run. Safe to run more than once.

alter table public.mail_connections drop constraint if exists mail_connections_pkey;
alter table public.mail_connections add constraint mail_connections_pkey primary key (user_id, email);
