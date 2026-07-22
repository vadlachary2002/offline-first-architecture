# Backend overview — what the server's job is in offline-first

In a normal app the **server is the source of truth** and the UI is a thin window
onto it. In offline-first we flip that: the **client's local store is the source of
truth**, and the server becomes a **shared sync point** that every device reconciles
against.

That flip means a dumb CRUD API is not enough. The server has to provide four things
the client needs to sync safely:

| The server must… | Why | Where in this repo |
|---|---|---|
| Put a **version number** on every change | So a client can ask "what changed since X?" | `tasks.version` + `tasks_version_seq` |
| Serve a **delta** ("changes since X") | So clients don't re-download everything | `GET /sync/pull` |
| Be **idempotent** | So a retried offline mutation isn't applied twice | `processed_mutations` table |
| Keep **tombstones** for deletes | So other devices learn a row was deleted | `tasks.deleted_at` |

Read the docs in order:

1. [`01-sync-protocol.md`](01-sync-protocol.md) — versioning, delta pull, push, bootstrap.
2. [`02-idempotency-and-conflicts.md`](02-idempotency-and-conflicts.md) — mutation IDs, Last-Write-Wins, tombstones.
3. [`03-database-and-migrations.md`](03-database-and-migrations.md) — the schema and how it's built.

The matching **frontend** docs (how the client uses all this) live in
[`../../client/docs`](../../client/docs).

## The whole loop in one picture

```
 React UI ──reads──▶ IndexedDB (client source of truth)
    │                     ▲
    └─write─▶ local + queue│
                  │        │
            Sync engine (background)
             │ PUSH  POST /sync/push?  (idempotent, Last-Write-Wins)
             │ PULL  GET  /sync/pull?since=<version>
             ▼
   NestJS + TypeORM ──▶ Postgres (shared store, global version sequence)
```
