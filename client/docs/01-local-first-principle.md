# The local-first principle

## The problem

In a normal web app every action is a network request:

```
click → await POST /task → wait… → update UI
```

If the network is slow the UI is slow. If the network is down the app is broken. You
can't create a task on a plane.

## The solution

Invert it. The **local store is the source of truth**. Writes go there first and the UI
updates from it immediately. The network happens **afterwards, in the background**.

```
click → write IndexedDB (instant) → UI updates → [later] sync to server
```

The crucial detail: **this is true even when you're online.** We never branch on
`online ? writeServer : writeLocal`. It is *always* local-first. Being online only means
the background sync drains a moment sooner. That's what makes the behaviour identical and
predictable in both states.

## Alternatives & packages

- **True local-first (what we do)** — write local, sync in background. Feels instant, works offline.
- **Optimistic UI only** (e.g. **TanStack Query** mutations) — update a cache optimistically but the server is still the truth; limited offline durability.
- **Online-only CRUD** — the classic approach; simplest, but no offline.

Spectrum: online-only → optimistic cache → **full local-first**. Each step adds offline
capability and complexity.

## What it internally depends on

- A **durable** local store (survives reload/close) — IndexedDB here. See [`02-local-stores.md`](02-local-stores.md).
- **Client-generated IDs** so a brand-new offline record has a stable identity before it
  ever reaches the server (`crypto.randomUUID()` in `src/sync/actions.ts`).
- A **queue** so edits aren't lost between "made offline" and "confirmed by server".

## How it's implemented here

`applyLocalMutation` in `src/sync/syncEngine.ts` does exactly two durable things, in one
IndexedDB transaction, before any network call:

```ts
await db.transaction('rw', db.tasks, db.mutationQueue, async () => {
  op === 'delete' ? db.tasks.delete(payload.id) : db.tasks.put(payload); // local truth
  db.mutationQueue.add(mutation);                                        // remember to sync
});
scheduleSync(); // background, may run now or in 10 minutes — UI doesn't care
```

## More

- **Try it:** in the app, tick "Simulate offline", add and edit tasks — the UI never
  stalls, and a "N to sync" pill appears. Untick it and the queue drains.
- A new task shows a **"new · not synced"** badge until the server assigns it a version —
  a visible marker of the local-first → synced transition.
