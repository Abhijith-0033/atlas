# 0008: Notes organisation and local image attachments

Status: accepted

- Folders are an engine entity with an optional parent. The relation picker excludes the folder itself and its descendants. Deleting a folder moves nothing: notes pointing at a deleted folder show as Unfiled, and restoring the folder restores the grouping.
- Pin, favorite and archive are `toggleField`s (no dialog). Editing title, folder or body confirms. `update` now applies only the fields the form supplied, so schema defaults can never overwrite stored values such as `pinned`.
- Image attachments (PNG, JPEG, WebP, GIF, max 5 MB, from config) are stored as blobs in IndexedDB on the device only. They are not synced and are cleared on sign-out. Cloud storage, video, audio and file types arrive with the media and encryption phases. SVG is rejected because it can carry scripts.
- Rich text, checklists and drawing are not built yet.
