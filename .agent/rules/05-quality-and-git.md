# Quality and git

- `npm run check` (lint with zero warnings, typecheck, format check, tests with coverage floors, build) must pass before a change is reported done. Report real results, not assumptions, and say plainly what could not be run (database tests, browser tests, server functions, device features).
- Husky runs lint-staged on commit and enforces Conventional Commits (`feat(tasks): add board view`). Small pull requests, one concern each; no unrelated refactors.
- Pure domain and security modules keep coverage above the floors in `vite.config.ts`. Screens are covered by Playwright.
- Definition of done: reuse verified, CRUD complete, confirmations wired, accessibility and mobile checked, tests green, docs and ADRs updated, migration added if the schema changed.
- Plan first, then code. Never invent requirements; when the brief is ambiguous, pick the safest default and record it in an ADR.
