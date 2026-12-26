create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_secret text not null,
  label text not null default 'Device',
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  expired_at timestamptz,
  failures int not null default 0
);
create table notification_prefs (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  tz text not null default 'UTC',
  settings jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create table push_deliveries (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null,
  day text not null,
  status text not null default 'pending' check (status in ('pending','sent','retry','failed')),
  attempts int not null default 0,
  error text,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table push_subscriptions enable row level security;
alter table notification_prefs enable row level security;
alter table push_deliveries enable row level security;
create policy subs_owner on push_subscriptions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy prefs_owner on notification_prefs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy deliveries_read on push_deliveries for select to authenticated using (user_id = auth.uid()); -- written only by the scheduler (service role)

-- Scheduler: enable the pg_cron and pg_net extensions, then run once (replace the placeholders):
-- select cron.schedule('send-reminders', '* * * * *', $$
--   select net.http_post(
--     url := 'https://<project-ref>.supabase.co/functions/v1/send-reminders',
--     headers := jsonb_build_object('x-cron-secret', '<CRON_SECRET>', 'Content-Type', 'application/json'),
--     body := '{}'::jsonb) $$);
