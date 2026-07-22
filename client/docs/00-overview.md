# How the offline-first frontend works (start here)

This is the whole thing in plain words. Deeper docs follow; read them in order.

## The one idea everything is built on

> The UI **only ever talks to the local store** (IndexedDB). It never waits on the
> network. A background **sync engine** quietly reconciles the local store with the
> server. Online or offline, the write path is identical.

That single rule is why the app feels instant and works on a plane.

## The loop

```
 You click something
        │
        ▼
 1. Write to IndexedDB (instant)  ──▶ UI re-renders immediately (optimistic)
 2. Append the edit to a durable Mutation Queue
 3. Sync engine wakes up (debounced):
        PUSH the queue  ─────▶  server applies it (idempotent, Last-Write-Wins)
        PULL the delta  ◀─────  "everything changed since my cursor"
 4. Apply server's answer to IndexedDB ──▶ UI re-renders again if anything differs
```

If you're offline, step 3 simply waits. The queue holds your edits safely (it survives
a page reload) until the network comes back.

## The pieces (and which file)

| Piece | What it does | File |
|---|---|---|
| **Local store** | Durable data on the device (IndexedDB via Dexie) | `src/db.ts` |
| **Mutation queue** | Durable list of edits not yet confirmed | `mutationQueue` table in `src/db.ts` |
| **Sync engine** | Push/pull loop, online/offline, retries | `src/sync/syncEngine.ts` |
| **Actions** | `createTask` / `updateTask` / `deleteTask` | `src/sync/actions.ts` |
| **Reactivity** | Re-render when local data changes | `useLiveQuery`, `src/sync/useSyncStatus.ts` |
| **Sync indicator** | Offline / Syncing / Synced + queue count | `src/components/SyncIndicator.tsx` |

## The reading order

1. [`01-local-first-principle.md`](01-local-first-principle.md) — *always write local first.*
2. [`02-local-stores.md`](02-local-stores.md) — where data lives in a browser, and the options.
3. [`03-mutation-queue-and-sync-engine.md`](03-mutation-queue-and-sync-engine.md) — the queue, the loop, timing, the "is a worker slow?" question.
4. [`04-reactivity.md`](04-reactivity.md) — how the UI auto-updates (and what MobX is).
5. [`05-conflict-resolution.md`](05-conflict-resolution.md) — LWW vs CRDT vs OT, simply.
6. [`06-scaling-huge-data.md`](06-scaling-huge-data.md) — the "does a whole GB database go in the browser?" question.

The matching **backend** docs are in [`../../service/docs`](../../service/docs).
