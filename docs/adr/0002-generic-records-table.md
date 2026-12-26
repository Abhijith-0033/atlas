# 0002: One generic `records` table for engine-managed entities

Status: accepted (revisit before analytics and reporting phases)
Why: every entity shares id, version, soft delete and ownership, so one table keeps sync, RLS and the outbox RPC in a single code path. Adding an entity is a config change plus one value in the `entity` check constraint.
Trade-off: no per-column SQL constraints or relational joins. Entities that need reporting or relations (task recurrence, habit check-ins) get typed tables in later phases, with the same RLS pattern.
Known gaps: permanent deletes do not propagate to other devices yet (needs a tombstone), and rows skipped during pull because of in-flight local edits are not revisited until the conflict resolver exists.
