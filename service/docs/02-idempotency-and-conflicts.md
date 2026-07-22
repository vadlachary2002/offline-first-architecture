# Idempotency, conflicts & tombstones

Three separate problems the server must handle the moment writes can happen offline.

---

## Part A — Idempotency (don't apply the same edit twice)

### The problem

The client made an edit offline and queued it. It pushes, the server applies it, but
the **response is lost** (network drops). The client didn't get the ack, so it retries
the same edit. Without protection the server applies it twice.

### The solution

Every mutation carries a **client-generated `mutationId` (UUID)**. The server keeps a
ledger of IDs it has already applied. A repeat ID is recognised and **skipped**.

### Alternatives & packages

- **Dedup ledger table (what we use)** — a row per processed mutationId.
- **`Idempotency-Key` HTTP header** — same idea at the transport layer (Stripe-style).
- **Natural idempotency** — design writes so re-applying is harmless (e.g. `SET status='done'`). Works for updates, not for "create" or "increment".

### What it internally depends on

A uniquely-keyed table and a check inside the **same transaction** as the write, so
"record the mutation" and "apply the write" commit together or not at all.

### How it's implemented here

`processed_mutations(mutation_id PK, result_version)`. In `sync.service.ts` each
mutation runs in `dataSource.transaction(...)`: if the id already exists → return the
current row with status `skipped`; otherwise apply and insert the ledger row.

---

## Part B — Conflict resolution (two edits to the same row)

### The problem

Device A and Device B both edit task X while offline. Both come online. Whose change wins?

### The solution — Last-Write-Wins (LWW)

Compare the edit timestamps; the **later** edit wins. Simple and deterministic. The
loser gets the server's authoritative row back (status `conflict`) and overwrites its
local copy.

### Alternatives & packages

- **LWW (what we use)** — one timestamp per row/field. Simple; can silently drop a change.
- **CRDTs** — data structures that *merge* instead of picking a winner. Best for collaborative text. Libraries: **Yjs**, **Automerge**.
- **Operational Transform (OT)** — older, complex (Google Docs). Mostly superseded by CRDTs.
- **Merge / reject with 409** — hand the conflict back to the app or user to resolve.

Most real apps use **LWW for structured fields + a CRDT only for rich-text fields**.

### What it internally depends on

A comparable "when was this edited" value on every row (`updated_at`). We trust the
client's edit time; a stricter system would use server-assigned versions or vector clocks
to avoid clock-skew issues.

### How it's implemented here

```ts
if (existing && existing.updatedAt > incomingUpdatedAt) {
  return conflict(existing);   // incoming edit is older → server keeps its row
}
// else apply, stamp a new version
```

---

## Part C — Tombstones (syncing deletes)

### The problem

If a delete just runs `DELETE FROM tasks`, the row vanishes. A device that was offline
during the delete pulls the delta, doesn't see the row, and has **no way to know it was
removed** — so it keeps showing a ghost task forever.

### The solution

Don't physically delete. Set `deleted_at` and bump the version. The delete now **is a
change** with a version number, so it flows through `pull` like any other. Clients see
`deletedAt != null` and remove the row locally.

### Alternatives & packages

- **Soft-delete column (what we use).**
- **Change-log entry** of type `delete`.
- Eventually **hard-delete old tombstones** in a background job once every device has
  certainly synced past them (garbage collection).

### What it internally depends on

`deleted_at` being part of the same versioned row so it participates in delta pulls.

### How it's implemented here

Delete sets `deletedAt = updatedAt` and `version = nextval(...)`. `pull` returns
tombstones; `bootstrap` does not (a fresh client never knew the row).
