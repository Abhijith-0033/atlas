-- Private bucket. Limits and allowed types are enforced by the server, not by the client.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attachments', 'attachments', false, 26214400, array[
  'image/png','image/jpeg','image/webp','image/gif',
  'audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav',
  'video/mp4','video/webm','video/quicktime','application/pdf','text/plain'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Each user can only touch objects under a folder named with their own user id.
create policy attachments_read on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
create policy attachments_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
create policy attachments_update on storage.objects for update to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
create policy attachments_delete on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);

create table attachment_meta (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  note_id uuid not null,
  name text not null check (char_length(name) between 1 and 100),
  type text not null,
  size bigint not null check (size >= 0 and size <= 26214400),
  remote_path text not null,
  updated_at bigint not null,
  deleted_at bigint
);
create index attachment_meta_user_updated on attachment_meta (user_id, updated_at);
alter table attachment_meta enable row level security;
create policy attachment_meta_owner on attachment_meta for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and remote_path like auth.uid()::text || '/%');
