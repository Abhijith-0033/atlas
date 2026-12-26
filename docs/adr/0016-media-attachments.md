# 0016: Media in notes (images, camera, audio, video, drawings, files)

Status: accepted

- One attachment pipeline: pick files, take a photo (`capture`), record audio (MediaRecorder: start, pause, resume, stop, preview, save), or draw (pointer events: touch, stylus, mouse). Recordings and drawings become ordinary attachments, so rename, remove and playback are shared.
- Rules live in `domain/notes/attachmentRules.ts`: allowed types come from config (images, audio, video, PDF, plain text), SVG and executables are rejected, the size limit comes from settings (ceiling 25 MB, default 10 MB). Codec parameters are ignored when classifying.
- Drawing history (undo, redo, tool widths) is pure and tested in `domain/notes/drawing.ts`. Stroke colors are CSS token names, so they follow the theme; the saved PNG is flattened onto the surface color so it reads in any theme. Saved drawings are images, not editable strokes.
- Removing and renaming an attachment confirm first. Starting, pausing and saving a recording are not edits of existing data.
- Limits: files are stored on this device only (not synced, cleared on sign-out) until the cloud storage phase. Drawing needs a pointing device. Audio needs https and microphone permission; behavior varies by browser, and iOS records m4a. There is no speech-to-text, no per-recording duration stored, and no video recording from the camera.
