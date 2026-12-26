-- pgTAP. Run with `supabase test db`. Proves users cannot touch each other's data and the sync function is idempotent.
begin;
select plan(14);

-- Every user-owned table has row level security on.
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname in ('records','sync_ops','push_subscriptions','notification_prefs','push_deliveries','user_settings','attachment_meta') and c.relrowsecurity),
  7, 'row level security is enabled on all user-owned tables');

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');

-- User A writes a record through the sync function.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is(apply_sync_op('11111111-1111-1111-1111-111111111111', 'tasks', '22222222-2222-2222-2222-222222222222', 'create',
  '{"id":"22222222-2222-2222-2222-222222222222","title":"A task","version":1,"updatedAt":1,"deletedAt":null}'::jsonb), 'applied', 'first write applies');
select is(apply_sync_op('11111111-1111-1111-1111-111111111111', 'tasks', '22222222-2222-2222-2222-222222222222', 'create',
  '{"id":"22222222-2222-2222-2222-222222222222","title":"A task","version":1,"updatedAt":1,"deletedAt":null}'::jsonb), 'duplicate', 'retrying the same operation id is a no-op');
select is(apply_sync_op('33333333-3333-3333-3333-333333333333', 'tasks', '22222222-2222-2222-2222-222222222222', 'update',
  '{"id":"22222222-2222-2222-2222-222222222222","title":"Stale","version":1,"updatedAt":2,"deletedAt":null}'::jsonb), 'conflict', 'a stale version is reported as a conflict');
select is((select count(*)::int from records), 1, 'user A sees their own record');

insert into attachment_meta (id, note_id, name, type, size, remote_path, updated_at)
values ('44444444-4444-4444-4444-444444444444', '22222222-2222-2222-2222-222222222222', 'a.png', 'image/png', 10, '00000000-0000-0000-0000-00000000000a/44444444-4444-4444-4444-444444444444', 1);

-- User B cannot see, change or delete it, and cannot write rows owned by A.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from records), 0, 'user B sees nothing of A');
update records set data = '{"title":"hijacked"}'::jsonb where id = '22222222-2222-2222-2222-222222222222';
delete from records where id = '22222222-2222-2222-2222-222222222222';
select throws_ok(
  $$insert into records (id, user_id, entity, data, version, updated_at) values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000a', 'tasks', '{}', 1, 1)$$,
  '42501', null, 'user B cannot insert a row owned by A');
select throws_ok(
  $$insert into push_deliveries (user_id, key, day) values ('00000000-0000-0000-0000-00000000000b', 'k', '2026-12-10')$$,
  '42501', null, 'clients cannot write delivery logs (scheduler only)');

select is((select count(*)::int from attachment_meta), 0, 'user B sees none of A''s attachment metadata');
select throws_ok(
  $$insert into attachment_meta (id, note_id, name, type, size, remote_path, updated_at) values (gen_random_uuid(), gen_random_uuid(), 'x.png', 'image/png', 1, '00000000-0000-0000-0000-00000000000a/stolen', 1)$$,
  '42501', null, 'user B cannot register a file inside A''s storage folder');
select throws_ok(
  $$insert into attachment_meta (id, note_id, name, type, size, remote_path, updated_at) values (gen_random_uuid(), gen_random_uuid(), 'x.png', 'image/png', 99999999999, '00000000-0000-0000-0000-00000000000b/big', 1)$$,
  '23514', null, 'metadata above the size limit is rejected');

-- Back as A: A's data is untouched by B's attempts.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select data->>'title' from records where id = '22222222-2222-2222-2222-222222222222'), 'A task', 'A''s record is unchanged');
reset role;
select is((select count(*)::int from sync_ops), 1, 'only the applied operation was recorded');

select * from finish();
rollback;
