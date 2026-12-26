# Atlas Workspace

`npm install && npm run dev`, then `npm run typecheck`.
Local-only mode works with no setup. For accounts and sync: create a Supabase project, copy `.env.example` to `.env`, fill both values, and run `supabase/migrations/0001_records_and_sync.sql` in the SQL editor.
Rules every change follows: AGENTS.md. Decisions: docs/adr.
Remaining ideas: translate every screen (the catalog covers navigation and common buttons today), right-to-left layouts, accounts without passwords, scheduled backups, day-time scheduling in the calendar.

## Push setup (optional)

1. `npx web-push generate-vapid-keys`. Put the public key in `.env` as `VITE_VAPID_PUBLIC_KEY`.
2. Run migration `0007_push.sql`, enable `pg_cron` and `pg_net`, and add the cron snippet at its end.
3. `supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@example.com CRON_SECRET=...`
4. `supabase functions deploy send-reminders --no-verify-jwt`

## Quality

`npm run check` runs lint, typecheck, format check, tests with coverage and the build. `npm run e2e` runs Playwright (`npx playwright install` first). Database tests: `supabase test db`. See `docs/adr/0013-quality-gates.md` and `docs/architecture-debt.md`.

## Account deletion (optional server function)

`supabase functions deploy delete-account` (keep JWT verification on). It uses the default project secrets. Without it, Settings still erases data on the device, and the Delete my account button reports that it could not reach the server.

## Deploying on Cloudflare Pages

Build command `npm run build`, output directory `dist`. `public/_headers` applies the security headers and cache rules. Use https only (service worker, push, microphone, camera and biometrics all require it).

## Auth email setup (Supabase dashboard)

1. Authentication, URL Configuration: set the Site URL to your deployed origin and add it, plus `http://localhost:5173`, to Redirect URLs.
2. Authentication, Providers, Email: turn on "Confirm email". Keep the default minimum password length at 8 or higher.
3. Authentication, Emails: review the confirmation and reset templates. For production, add your own SMTP provider because the built-in one is heavily rate limited.
