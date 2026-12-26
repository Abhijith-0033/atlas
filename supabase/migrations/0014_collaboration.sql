-- Profiles with unique usernames (no emails exposed to other users).
create table if not exists public.profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null default '' check (char_length(display_name) <= 60),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy profiles_read_auth on public.profiles
  for select to authenticated
  using (true);

create policy profiles_insert_self on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy profiles_update_self on public.profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy profiles_delete_self on public.profiles
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Per-record collaboration invitations, roles, and task assignee flag.
create table if not exists public.record_collaborators (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null,
  entity text not null check (entity in ('tasks','notes','goals','habits')),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  collaborator_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'editor' check (role in ('editor','viewer')),
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  is_assignee boolean not null default false,
  record_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (record_id, collaborator_id),
  check (owner_id <> collaborator_id)
);

create index if not exists record_collaborators_collab_status_idx on public.record_collaborators (collaborator_id, status);
create index if not exists record_collaborators_record_idx on public.record_collaborators (record_id);
create index if not exists record_collaborators_owner_idx on public.record_collaborators (owner_id);

alter table public.record_collaborators enable row level security;

create policy rc_select on public.record_collaborators
  for select to authenticated
  using ((select auth.uid()) = owner_id or (select auth.uid()) = collaborator_id);

create policy rc_insert_owner on public.record_collaborators
  for insert to authenticated
  with check ((select auth.uid()) = owner_id and owner_id <> collaborator_id);

create policy rc_update_party on public.record_collaborators
  for update to authenticated
  using ((select auth.uid()) = owner_id or (select auth.uid()) = collaborator_id)
  with check ((select auth.uid()) = owner_id or (select auth.uid()) = collaborator_id);

create policy rc_delete_party on public.record_collaborators
  for delete to authenticated
  using ((select auth.uid()) = owner_id or (select auth.uid()) = collaborator_id);

-- Enforce column-level authorization on record_collaborators updates.
create or replace function public.enforce_collab_update()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  new.owner_id := old.owner_id;
  new.collaborator_id := old.collaborator_id;
  new.record_id := old.record_id;
  new.entity := old.entity;
  if (select auth.uid()) = old.collaborator_id and (select auth.uid()) <> old.owner_id then
    -- Collaborators may only accept or decline their invite.
    new.role := old.role;
    new.is_assignee := old.is_assignee;
    new.record_snapshot := old.record_snapshot;
    if new.status not in ('accepted','declined') then
      raise exception 'Collaborators may only accept or decline invitations';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_enforce_collab_update on public.record_collaborators;
create trigger trg_enforce_collab_update
  before update on public.record_collaborators
  for each row execute function public.enforce_collab_update();

-- Prevent collaborators from hijacking ownership or changing record entity/id.
create or replace function public.prevent_records_ownership_change()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  new.id := old.id;
  new.user_id := old.user_id;
  new.entity := old.entity;
  return new;
end $$;

drop trigger if exists trg_prevent_records_ownership_change on public.records;
create trigger trg_prevent_records_ownership_change
  before update on public.records
  for each row execute function public.prevent_records_ownership_change();

-- Replace broad `records_owner` policy with granular policies supporting accepted collaborators and task assignees.
drop policy if exists records_owner on public.records;

create policy records_select on public.records
  for select to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.record_collaborators rc
      where rc.record_id = records.id
        and rc.collaborator_id = (select auth.uid())
        and rc.status = 'accepted'
        and (
          records.entity <> 'tasks'
          or rc.is_assignee = true
          or rc.role = 'editor'
        )
    )
  );

create policy records_insert_owner on public.records
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy records_update_owner_or_collab on public.records
  for update to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.record_collaborators rc
      where rc.record_id = records.id
        and rc.collaborator_id = (select auth.uid())
        and rc.status = 'accepted'
        and (rc.role = 'editor' or (records.entity = 'tasks' and rc.is_assignee = true))
    )
  )
  with check (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.record_collaborators rc
      where rc.record_id = records.id
        and rc.collaborator_id = (select auth.uid())
        and rc.status = 'accepted'
        and (rc.role = 'editor' or (records.entity = 'tasks' and rc.is_assignee = true))
    )
  );

create policy records_delete_owner on public.records
  for delete to authenticated
  using ((select auth.uid()) = user_id);
