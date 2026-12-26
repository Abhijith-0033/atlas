# 0015: Rich text notes

Status: accepted

- Editor: Tiptap (ProseMirror) with headings, bold, italic, bullet and numbered lists, checklists, links, undo and redo. It is loaded lazily the first time a note form opens, so it never affects first paint.
- Storage: notes keep a ProseMirror JSON document in `doc` (never HTML, so no markup injection) and a derived plain-text `body` mirror. The mirror is computed by a pure `derive` hook in the entity engine and powers search and previews; search ignores the JSON. Older plain-text notes open unchanged and gain a `doc` when next saved.
- Safety: links allow only http, https and mailto; unsafe links in stored or synced content are stripped before rendering (`sanitizeDoc`). Link entry uses an inline field, not a native prompt.
- Not yet: private notes still use plain text (they will adopt the same document format), and images, audio, video, files and drawings inside a note body are the next media phase.
