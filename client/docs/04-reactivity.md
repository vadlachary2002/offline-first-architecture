# Reactivity — how the UI updates itself

## The problem

The sync engine changes IndexedDB from the *background* (a pull arrives, a conflict
overwrites a row). The UI is a separate thing. How does the screen update when data
changes underneath it, **without** you manually wiring "after every write, re-render"?

## The solution

A **reactive query**: you *read* data by subscribing to it. When the underlying data
changes — from a user action **or** from a background sync — the subscription fires and
only the components reading that data re-render. You never call "refresh" yourself.

## What is MobX (since Linear uses it)?

MobX is a reactivity library. You mark data **observable**; any component that *reads* it
is automatically re-run when it changes. Linear keeps its whole store in memory as
observable objects, so a synced change instantly reflects everywhere it's shown. It's the
"read = subscribe, write = notify" idea — the same idea behind Vue's `ref`/`reactive` and
modern **signals**.

## Alternatives & packages

Two flavours of "reactive read" matter here:

**Reactive *store* (in-memory state):**
- **MobX** — fine-grained observables (Linear).
- **Signals** — `@preact/signals`, SolidJS, Angular signals, Vue reactivity.
- **Zustand / Jotai / Valtio** — lightweight React stores (Valtio is proxy-based, MobX-like).
- **Redux** — works, but coarse and boilerplate-heavy for a big object graph.

**Reactive *database query* (what we need, because our data lives in IndexedDB):**
- **Dexie `useLiveQuery` (what we use)** — re-runs the query when the tables it read change.
- **RxDB** subscriptions, **PouchDB** changes feed, **WatermelonDB** observables.

For our app the DB *is* the state, so a live **query** is the natural fit — no separate
in-memory store to keep in sync with IndexedDB.

## What it internally depends on

- `useLiveQuery` depends on Dexie's **change notifications** (it watches which tables a
  query touched and re-runs it when they're written).
- The sync-status indicator depends on React's **`useSyncExternalStore`** — a tiny
  subscribe/get-snapshot bridge for non-React state (the engine's status object).

## How it's implemented here

Tasks (data in IndexedDB) — `src/components/TaskBoard.tsx`:

```ts
const tasks = useLiveQuery(() => db.tasks.orderBy('updatedAt').reverse().toArray(), [], []);
```

A background pull writes `db.tasks` → this query re-runs → the board re-renders. No manual
refresh anywhere.

Sync status (data in the engine, not the DB) — `src/sync/useSyncStatus.ts`:

```ts
export const useSyncStatus = () => useSyncExternalStore(subscribeToStatus, getStatus);
```

## More

- The reason this feels magical: **the UI has one source of truth (IndexedDB)** and both
  your clicks and the server's changes flow through it. There's no second copy to reconcile.
- If you used MobX/Zustand instead, you'd hold tasks in an in-memory observable and write
  *both* it and IndexedDB — more moving parts. Live queries collapse that to one.
