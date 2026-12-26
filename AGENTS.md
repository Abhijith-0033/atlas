# Repo rules (binding for every change)

Full rules are in `.agent/rules/` and workflows in `.agent/workflows/`; this file is the short version.

Layers, lowest first: `domain` (pure) < `core` < `shared` < `features` < `app`. Imports only go downward; `tools/architecture.test.ts` enforces it.

1. Reuse first. Search before writing. A second use of any logic moves it to `src/shared` or `src/core` in the same change.
2. All CRUD goes through `createEntityModule` (`defineEntity` config + `useEntityMutations`). Add a feature by adding config, not plumbing.
3. All confirmations use `useConfirm()` / `ConfirmDialog`. No `window.confirm`, no per-module dialogs. Edit, delete, restore, permanent delete and discard always confirm.
4. All modals render through `shared/ui/Modal`. All colors, spacing and radii come from `tokens.css`.
5. UI never touches Dexie directly; writes are transactional and append to the outbox.
6. TypeScript strict, no `any`. Validate with Zod. User-facing strings move to i18n as soon as `react-i18next` lands.
7. Mobile first (360px), 44px touch targets, WCAG 2.2 AA, reduced motion respected.
8. Plan, reuse, test, then report real lint/typecheck/test results.
