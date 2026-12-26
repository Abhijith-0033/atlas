# Run a phase

1. Plan: list the screens and entities in scope and which shared pieces you will reuse. State open questions with a safe default.
2. Build in small steps, domain first (pure and tested), then core, then UI.
3. Verify with `npm run check`. Run `npm run e2e` and `supabase test db` when the change touches screens or the database.
4. Update docs and ADRs, then report: what changed, what was verified, what could not be run, and what is still pending.
