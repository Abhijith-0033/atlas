-- Private-note files are encrypted on the device and uploaded as opaque bytes.
alter table attachment_meta add column if not exists enc_meta text;

update storage.buckets
set allowed_mime_types = array_append(allowed_mime_types, 'application/octet-stream')
where id = 'attachments' and not ('application/octet-stream' = any(allowed_mime_types));
