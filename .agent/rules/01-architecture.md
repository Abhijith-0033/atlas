# Architecture

- Layers, lowest first: `domain` (pure rules, schemas, entity definitions) < `core` (storage, sync, crypto, auth, adapters, hooks) < `shared` (UI kit and patterns) < `features` < `app` (composition). Imports only go downward. `tools/architecture.test.ts` enforces this, plus: screens never import the database (use `core/queries` and the entity engine), no direct Dexie writes outside `core`, features never import other features, `domain` imports only itself, `shared/lib` and `core/config`.
- Vendor access (Supabase, Web Push, WebAuthn, jsPDF) stays behind `core/adapters` or a dynamic import so it can be swapped or lazy-loaded.
- Server and app share code only through `domain` files that use relative `.ts` imports (see `domain/notifications/reminders.ts`), so the Edge Function and the app cannot disagree.
- TypeScript strict, no `any`, no default exports except lazy-loaded components.
- A decision that changes a rule or adds a trade-off gets an ADR in `docs/adr/` (next number). The architecture baseline is empty; never add to it without an ADR.
