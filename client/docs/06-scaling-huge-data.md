# Scaling — does a whole GB database go into the browser?

This is the question that decides whether offline-first is even feasible for a real app.

## The problem

A tenant's Postgres tables can be **gigabytes** — millions of rows. The browser obviously
can't (and shouldn't) hold all of that. So how do Linear-style apps keep data local
without copying the entire database onto every device?

## The solution — you replicate a **bounded working set**, not the whole DB

There are three strategies. The right one depends on how big *per-user* data is:

**A. Full replication** — copy everything, then sync deltas.
This is what **Linear** does — and it only works because a Linear workspace is *small*
(issues are tiny text records, tens of MB). It does **not** work for GB-scale tables.
*(This demo uses full replication because the dataset is 6 tasks.)*

**B. Partial replication / "shapes"** — replicate only the slice the user needs, defined
by a query. This is the real answer for big data:

> Instead of "sync all 10M orders", you declare: *"sync orders where `assignee = me` and
> `status != archived` from the last 90 days"* → maybe 2,000 rows, not 10M.

The engine keeps *that shape* live and synced. Navigate elsewhere → subscribe to a
different shape. Data you don't need is never on the device. **ElectricSQL** calls these
**Shapes**; **PowerSync** calls them **sync rules / buckets**.

**C. Lazy / on-demand + cache** — fetch when needed, cache locally, evict old. Scales to
unlimited server data because you only hold what you've touched. This is closer to
**TanStack Query** persistence than to "true" offline-first.

## About the memory worry

- IndexedDB is **disk-backed, not RAM** — 300 MB there is not 300 MB of memory.
- But you still shouldn't hold GBs client-side: it's slow to query/sync and the browser can
  **evict** it under storage pressure. So: **replicate a bounded slice, keep the server as
  the big store.**
- "It only pulls data since the last sync" is true for the **steady state** (deltas). The
  **initial** load pulls the defined *subset* (a shape), not the whole table.

## Alternatives & packages — and what they use internally

You rarely hand-build partial replication. What the engines do under the hood:

| Engine | Client store (internally) | Server side (internally) | Big-data strategy |
|---|---|---|---|
| **ElectricSQL** | SQLite-WASM / IndexedDB | reads **Postgres logical replication (WAL)** | Shapes |
| **PowerSync** | SQLite (WASM / native) | change stream from Postgres/Mongo/MySQL | Sync rules / buckets |
| **Replicache / Zero** | IndexedDB (object store) | your endpoints + a version cursor | client-view / query-driven |
| **RxDB** | IndexedDB / OPFS / SQLite adapter | your replication endpoints | query-based replication |
| **Yjs** | IndexedDB (`y-indexeddb`) | any transport | per-document (you scope by doc) |

Notice the pattern: **on the client it almost always bottoms out at IndexedDB or SQLite
(which itself sits on OPFS/IndexedDB)**; on the server it bottoms out at a **change-log or
Postgres's replication log** — the same versioned-delta idea this project builds by hand.

## What it internally depends on

- A server that can express "give me the rows matching *this filter* that changed since
  *this cursor*" — i.e. delta sync **plus a predicate**.
- A client store that can hold and index the working set (IndexedDB/SQLite).

## How it relates to this repo

This project deliberately uses **full replication** (Strategy A) because 6 tasks fit
trivially — it keeps the sync logic readable. To grow it toward real scale you would:

1. Change `GET /sync/bootstrap` and `GET /sync/pull` to accept a **filter** (assignee,
   date range, project) — a shape.
2. Only store that slice locally; subscribe to a new shape when the user navigates.
3. Everything else — the queue, LWW, tombstones, the cursor — stays exactly the same.

## More

- **ElectricSQL "is it a package?"** — it's a *system*: a sync **service** you run in front
  of Postgres **plus** a client library. Not a single npm install; the server half is what
  makes Shapes and delta sync work at scale.
- Rule of thumb: if per-user data is **≤ ~tens of MB**, full replication (Linear-style) is
  simplest. Beyond that, reach for **shapes/partial replication**.
