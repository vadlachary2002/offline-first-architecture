# Where data lives in the browser (local stores)

## The problem

Local-first needs somewhere on the device to keep data that: survives a reload, holds
more than a few KB, and can be queried. So — where, exactly?

## The solution

The browser gives a few **durable storage primitives**. Pick by size and query needs:

| Store | Size | Queryable? | Good for |
|---|---|---|---|
| **localStorage** | ~5 MB, strings, synchronous | No | tiny prefs, a token |
| **IndexedDB** | Large (100s of MB → GBs) | Yes (indexes, ranges) | **real offline data — what we use** |
| **OPFS** (Origin Private File System) | Large, real files | It's files | backing store for SQLite-WASM |
| **Cache API** | Large | No (URL-keyed) | caching the app shell (via a Service Worker) |
| **SQLite compiled to WASM** | Large (stored *inside* OPFS/IndexedDB) | **Full SQL** | when you want real relational queries client-side |

**Key insight:** IndexedDB and OPFS are the only *physical* durable layers in a browser.
Everything fancier — a SQL engine, a CRDT store — is **built on top of one of them**. So
"what does an offline library use under the hood?" almost always bottoms out at IndexedDB
or OPFS. (On mobile/desktop — React Native, Electron, Tauri — you instead get **native
SQLite** directly, no browser limits.)

## Alternatives & packages

Raw IndexedDB is verbose and callback-heavy, so nobody uses it directly. Wrappers:

- **Dexie (what we use)** — clean async/Promise API over IndexedDB, plus live queries.
- **idb** — a tiny Promise wrapper, lower-level than Dexie.
- **RxDB** — reactive DB with built-in replication & conflict handling (IndexedDB or other adapters).
- **SQLite-WASM** (`wa-sqlite`, `sql.js`) — full SQL in the browser, stored in OPFS/IndexedDB.
- **TinyBase**, **PouchDB** — other local stores with their own sync stories.

## What it internally depends on

Dexie depends on **IndexedDB**, which the browser persists to disk. Important: IndexedDB
is **disk-backed, not RAM** — holding 200 MB there does not mean 200 MB of memory. (But
the browser can *evict* it under storage pressure, so it's a cache, not a vault — see
[`06-scaling-huge-data.md`](06-scaling-huge-data.md).)

## How it's implemented here

`src/db.ts` declares three IndexedDB tables through Dexie:

```ts
this.version(1).stores({
  tasks: 'id, status, updatedAt',   // the working set the UI reads
  mutationQueue: '++seq, mutationId', // durable pending edits (auto-increment order)
  meta: 'key',                       // small key/value — holds the sync cursor
});
```

The string after each table name lists its **indexed** columns — the ones you're allowed
to query/sort by (`db.tasks.orderBy('updatedAt')`).

## More

- **Inspect it live:** browser DevTools → Application → IndexedDB → `offline-first-demo`.
  You'll literally see the `tasks`, `mutationQueue`, and `meta` tables and their rows.
- Reload the page with the network off — the data is still there. That's IndexedDB, not a
  server round-trip.
