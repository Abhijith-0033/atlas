# 0017: Attachment sync through private storage

Status: accepted

- Bytes live in a private Supabase Storage bucket at `<user id>/<attachment id>`; storage policies allow a user only their own folder. The bucket enforces the size ceiling (25 MB) and the allowed MIME types, so the client cannot raise them. Metadata (name, type, size, path, tombstone) lives in `attachment_meta` with row-level security whose check also forces the path into the owner's folder.
- Offline first: a new file is stored locally as `pending`, shown immediately, and uploaded by the sync loop. Renames re-sync metadata only. Removal marks the file deleted, the loop removes the object and writes a tombstone, and other devices drop their copy when they pull it.
- Other devices learn of a file from metadata only and download the bytes on demand (data-friendly on mobile). Failed downloads show a message and can be retried.
- Pending files count toward the sync badge and the sign-out warning, and signing out clears the device only after that warning.
- Limits: files are not end-to-end encrypted (they are private and access-controlled, but the server can read them); private notes still have no media. Conflicting renames resolve by latest timestamp. A permanently deleted note's files are removed the next time the Notes screen opens. Storage on the free tier is about 1 GB.
