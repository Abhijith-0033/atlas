create table user_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at bigint not null
);
alter table user_settings enable row level security;
create policy settings_owner on user_settings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
