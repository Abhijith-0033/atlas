-- Generic per-user record store used by the entity engine (see docs/adr/0002).
create sequence if not exists records_seq;

create table records (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entity text not null check (entity in ('tasks','notes','habits')),
  data jsonb not null,
  version int not null check (version > 0),
  deleted_at bigint,
  updated_at bigint not null,
  seq bigint not null default nextval('records_seq')
);
create index records_user_seq on records (user_id, seq);

create table sync_ops (
  op_id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  applied_at timestamptz not null default now()
);

alter table records enable row level security;
alter table sync_ops enable row level security;
create policy records_owner on records for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy sync_ops_owner on sync_ops for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Idempotent by op id; rejects writes whose version is not newer than the server's.
create or replace function apply_sync_op(p_op_id uuid, p_entity text, p_record_id uuid, p_op text, p_payload jsonb)
returns text language plpgsql security invoker set search_path = public as $$
declare v_current int; v_incoming int;
begin
  if exists (select 1 from sync_ops where op_id = p_op_id) then return 'duplicate'; end if;
  if p_op = 'purge' then
    delete from records where id = p_record_id;
  else
    v_incoming := (p_payload->>'version')::int;
    select version into v_current from records where id = p_record_id for update;
    if v_current is not null and v_current >= v_incoming then return 'conflict'; end if;
    insert into records (id, entity, data, version, deleted_at, updated_at)
    values (p_record_id, p_entity, p_payload, v_incoming, (p_payload->>'deletedAt')::bigint, (p_payload->>'updatedAt')::bigint)
    on conflict (id) do update set data = excluded.data, version = excluded.version,
      deleted_at = excluded.deleted_at, updated_at = excluded.updated_at, seq = nextval('records_seq');
  end if;
  insert into sync_ops (op_id) values (p_op_id);
  return 'applied';
end $$;
grant execute on function apply_sync_op(uuid, text, uuid, text, jsonb) to authenticated;
