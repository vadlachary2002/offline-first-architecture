# The mutation queue & the sync engine

This is the heart of the whole system.

## The problem

You made edits while offline. They must (a) not be lost, (b) reach the server **in
order** once you reconnect, and (c) survive a page reload in the meantime. And when
should the syncing even happen — constantly? On a timer?

## The solution

Two parts:

1. **A durable mutation queue.** Every edit is appended as a row in IndexedDB *before*
   any network call. Even if you close the tab, it's still there next time.
2. **A background sync engine** that drains the queue (**PUSH**) and then fetches the
   server's delta (**PULL**) — triggered by *events*, not constant polling.

## When does sync run? (the timing question)

**Event-driven, not a fixed clock.** Triggers, cheapest to rarest:

| Trigger | When | In this repo |
|---|---|---|
| On mutation | you edited something (debounced ~300ms to batch fast edits) | `scheduleSync()` |
| On reconnect | `online` event fires | `window.addEventListener('online', …)` |
| On focus | you switch back to the tab | `visibilitychange` |
| Interval fallback | every 15s, in case nothing else fired | `setInterval` |
| Backoff retry | after a failure: 1s → 2s → 4s … | `scheduleBackoffRetry()` |

Two things keep it from being "too frequent": **debouncing** (10 keystrokes → 1 push) and,
in a real app, a **WebSocket** so the server tells you when to pull instead of you polling.
This repo keeps it HTTP-only for clarity, so the 15s interval is the fallback pull.

## "Isn't a background worker a performance bottleneck?"

No — a worker *prevents* the bottleneck. The local write is instant (one IndexedDB
transaction). The expensive part (network + processing the response) is what you move
**off the UI's path** so scrolling and typing never stutter. Costs and how they're tamed:

| Cost | Mitigation |
|---|---|
| Too many requests | debounce + batch the whole queue into one push |
| Big payloads | server sends **deltas**, not the whole table |
| Writing many rows | one Dexie transaction, and IndexedDB is async/disk-backed |
| (If in a Web Worker) copying data across threads | keep messages small — send deltas |

In this demo the engine runs on the main thread (simplest to read). In a heavy app you'd
move it into a **Web Worker** so serialization never touches the UI thread. Note: a
**Service Worker** is a *different* thing — it caches the app shell so the page loads
offline; it is not the data sync loop. People confuse the two because of the name.

## Alternatives & packages

- **Hand-rolled queue + engine (this repo)** — best for *understanding* the mechanism.
- **Replicache / Zero** — production engines built exactly around a mutation queue + puller (closest to this design, and to Linear's).
- **RxDB replication**, **ElectricSQL**, **PowerSync** — give you the loop; you configure it.
- **TanStack Query** persisted mutations — a lighter "retry when back online" without a full local DB.

## What it internally depends on

- The **local store** for both the working set and the queue (`src/db.ts`).
- The browser's **`navigator.onLine`** + `online`/`offline` events (plus our
  `simulateOffline` flag) to know when to even try.
- The **server's idempotency + versioning** so a retried push is safe and a pull is cheap
  (see [`../../service/docs/02-idempotency-and-conflicts.md`](../../service/docs/02-idempotency-and-conflicts.md)).

## How it's implemented here (`src/sync/syncEngine.ts`)

```ts
async function syncNow() {
  if (isEffectivelyOffline()) return;         // simulateOffline || !navigator.onLine
  if (isSyncing) return;                        // guard: never two syncs at once
  isSyncing = true;
  try {
    await pushQueue();   // POST all queued mutations, then delete them from the queue
    await pullDelta();   // GET /sync/pull?since=cursor, apply changes, advance cursor
  } catch {
    scheduleBackoffRetry();                     // 1s,2s,4s… up to 30s
  } finally { isSyncing = false; }
}
```

`pushQueue` sends every queued mutation in one request, then for each result writes the
server's authoritative row back into IndexedDB (so local `version` catches up) and removes
the mutation from the queue. `pullDelta` asks only for `version > cursor` and moves the
cursor forward.

## More

- The queue is `++seq` (auto-increment) so edits replay in the exact order you made them.
- Each mutation carries a `mutationId` (UUID) — the server's idempotency key, so a retry
  after a lost response doesn't double-apply.
- Watch it: the sync bar shows **"Syncing… (N pending)"** as the queue drains and the
  **cursor vN** number climb after a pull.
