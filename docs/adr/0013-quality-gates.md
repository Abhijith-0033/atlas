# 0013: Quality gates

Status: accepted

- Local: Husky runs lint-staged (ESLint with zero warnings, Prettier) before each commit and checks Conventional Commit messages. `npm run check` runs everything CI runs except the database and browser jobs.
- CI (`.github/workflows/ci.yml`): lint, typecheck, format check, tests with coverage floors, production build and `npm audit` (high) on every PR; pgTAP row-level-security tests against a local Supabase; Playwright on desktop Chromium and iPhone WebKit; deploy to Cloudflare Pages from `main` only after all jobs pass. Dependabot proposes weekly updates.
- Architecture is enforced by `tools/architecture.test.ts` (layering, direct database writes, native dialogs, raw colors, confirmation exceptions) with a ratcheted baseline (see `docs/architecture-debt.md`).
- Coverage floors apply to the pure domain and security modules (currently above 90%): lines/functions/statements 80, branches 70. Screens are covered by end-to-end tests rather than line coverage.
- The pgTAP and Playwright suites are written but were not executed in the authoring environment (no Supabase stack or browsers there). Treat their first CI run as the real verification.
