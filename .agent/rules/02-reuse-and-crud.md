# Reuse and CRUD

- Search before writing. A second use of any logic moves to `domain`, `core` or `shared` in the same change. Do not copy components.
- All CRUD goes through `defineEntity` (`domain/entities.ts`) and `useEntityMutations` (`core/createEntityModule.ts`). A feature adds configuration, not plumbing. Generic screens: `EntityPage`, `EntityForm`, `ChildChecklist`, `MonthCalendar`, `ChartCard`.
- Every update, delete, restore, permanent delete, discard and bulk change confirms through `useConfirm()` (one `ConfirmDialog`). No native dialogs, no per-module confirmation markup. Intents live in `shared/ui/ConfirmDialog.tsx`; add an intent there, not a new dialog.
- Allowed exceptions, each tied to an ADR: `confirm: { edit: false, delete: false }` only on check-ins (ADR 0003); `quickSet` flips only a declared `toggleField` and is paired with an Undo toast; `discardCreated` only undoes a record the same action just created; `derive` computes stored fields (completion times, plain-text mirrors) and must be pure.
- Every user-visible entity ships create, read (list, search, filter), update and soft delete with Trash and restore, tested, before it is called done. No placeholder buttons and no mock data in committed code.
