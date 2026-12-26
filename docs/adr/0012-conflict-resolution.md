# 0012: Conflict resolution is explicit and per record

Status: accepted
The server rejects a write whose version is not newer than its own (ADR 0002). Rejected operations stay in the outbox flagged `conflict`, so nothing is lost. Settings shows one card per record with a field-by-field comparison (encrypted fields are flagged, never shown). The user chooses:

- Keep my version: this device's current copy is resubmitted at server version + 1, replacing the other change.
- Use the other version: this device's pending operations for the record are dropped and the server copy is stored locally (or the record is removed if it was permanently deleted elsewhere).
  Both choices confirm first. There is no automatic merge, by design: field-level merging needs per-field timestamps and is a later option. Resolved records resume normal sync; the sync loop is triggered by the new pending operation.
