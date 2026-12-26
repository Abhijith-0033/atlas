# Data, offline and security

- Local first: Dexie is the source of truth for the UI. Writes are transactional and queue an outbox operation; sync runs in the background. Never silently discard unsynced data. Conflicts surface in Settings for a human decision.
- A new synced entity needs: the entity config, a Dexie table and version bump (`core/db.ts`), the key in `domain/entity.ts`, and a migration that extends `records_entity_check`. Sync transacts over all tables, so nothing else lists them.
- Row Level Security on every user-owned table with a pgTAP test. No service-role keys in client code. Validate with Zod on client and server.
- Private notes and their files are encrypted on the device with the vault key (AES-GCM). Passwords, recovery keys, biometric secrets and the unwrapped key are never stored or logged. Re-wrapping always requires the password.
- The Content Security Policy in `public/_headers` allows only this origin and Supabase. If a change needs a new origin, update the policy, `tools/pwa-and-security.test.ts` and the ADR in the same change. Never add `unsafe-eval` or script `unsafe-inline`.
- Secrets live only in Supabase secrets and CI secrets; `.env.example` documents every variable.
