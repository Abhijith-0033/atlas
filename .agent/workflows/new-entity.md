# Add an entity

1. Define it in `src/domain/entities.ts` with `defineEntity` (schema, fields, titleField, optional `toggleField`, `children`, `derive`, `searchFields`, `ops`). Add its key to `src/domain/entity.ts` and to the `ENTITIES` list.
2. Add the Dexie table and a new `version(n)` in `src/core/db.ts`.
3. Add a migration extending `records_entity_check` in `supabase/migrations/`.
4. Render it: `EntityPage` for a list with create, edit, delete, trash and restore; add `views`, `rowDetail` or `renderBody` only if needed.
5. Add pure logic and tests under `src/domain/`, and a page entry in `src/app/App.tsx` (secondary pages go under More).
6. Check backup and restore, search (`domain/search`), calendar and reports to see whether the entity belongs there.
7. Write the ADR, run `npm run check`.
