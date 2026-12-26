# 0023: Reports and backup restore

Status: accepted

- Reports (today, last 7 days, last 30 days) are built by a pure function from stored records. Each figure is shown with the rule that produced it, compared with the same number of days immediately before, and exported as a PDF or CSV. Only figures that can be derived from recorded timestamps are included (tasks completed, habit completion, focus minutes, notes created, milestones completed, goals achieved), so earlier periods are never reconstructed from today's state. Tasks completed before completion times existed are not counted.
- The PDF is made in the browser with jsPDF, loaded only when a PDF is requested, so it adds nothing to first load. It uses a standard Latin font (non-Latin text may not render) and is not tagged for screen readers; the same report is on screen as real tables and as CSV.
- Restore analyses the file first and changes nothing until confirmed. Every record must pass the same schema the app uses and is rebuilt from its known fields (extra fields are dropped). Records whose id already exists are never overwritten; only missing ones are added, in one all-or-nothing transaction, and queued to sync. Private notes are restored only with the vault they belong to. Files over 25 MB or 100,000 records are refused. Settings, images and attachments are not restored.
- Not included: replacing or merging newer copies of existing records, restoring images, scheduled automatic backups, and report email or sharing.
