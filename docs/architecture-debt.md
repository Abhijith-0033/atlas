# Architecture debt

None. `tools/architecture.baseline.json` is empty, so every rule below is enforced with no exceptions by `tools/architecture.test.ts`.

Layers (a layer may import only from layers to its left):
`domain` (pure: entity definitions, business rules, schemas) < `core` (storage, sync, crypto, auth, adapters, hooks) < `shared` (UI kit and patterns) < `features` < `app` (composition).

Enforced rules: features do not import other features; `core` and `shared` do not import features; screens never import the database (they use `core/queries` and the entity engine); no direct Dexie writes outside `core`; `domain` imports nothing but itself, `shared/lib` and `core/config`; no native dialogs; no raw colors; only check-ins may skip the edit/delete confirmation.

If a rule must be broken temporarily, add the exact violation to the baseline in the same PR and record why in an ADR. The test also fails when a baselined item has been fixed, so the list can only shrink.
