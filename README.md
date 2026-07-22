# Offline-First Architecture — a hands-on learning project

A tiny **Linear-style task board** that works fully offline, built to *learn* how
offline-first (local-first) architecture works — a real hand-rolled sync engine, not a
black-box library.

- **`client/`** — React + Vite + TypeScript. Local store (IndexedDB via Dexie), a durable
  mutation queue, and a background sync engine.
- **`service/`** — NestJS + TypeORM + Postgres. Versioned delta-sync API, idempotency,
  Last-Write-Wins conflict resolution, tombstones.

> **Learn the concepts:** the deep explanations live in
> [`service/docs/`](service/docs/00-overview.md) (backend) and
> [`client/docs/`](client/docs/00-overview.md) (frontend). Start with the two `00-overview`
> files. Every doc follows: **the problem → the solution → alternatives & packages → what
> it depends on → how it's implemented here → more.**

---

## What it demonstrates

- **Local-first writes** — the UI reads/writes IndexedDB and never waits on the network.
- **A mutation queue** — offline edits are durable and replay in order on reconnect.
- **Delta sync** — the client pulls only "changes since version X", not the whole DB.
- **Idempotency** — a retried push never double-applies (client-generated mutation IDs).
- **Conflict resolution** — row-level Last-Write-Wins, visible in a two-tab demo.
- **Tombstones** — deletes sync correctly to other devices.
- **A live sync indicator** — Offline / Syncing (N pending) / Synced, + a "Simulate offline" toggle.

---

## Prerequisites

- **Node 20+**
- **Postgres running locally** (this was built against Homebrew Postgres 14).

---

## 1. Backend (`service/`)

```bash
cd service
cp .env.example .env          # adjust DB_USER / DB_PASSWORD for your machine
createdb offline_first_demo   # or set DB_NAME to a database you already have
npm install
npm run migration:run         # create the tables
npm run seed                  # 3 users + 6 sample tasks
npm run start:dev             # API on http://localhost:3001
```

### Environment keys (`service/.env`)

| Key | Meaning | Default |
|---|---|---|
| `DB_HOST` | Postgres host | `localhost` |
| `DB_PORT` | Postgres port | `5432` |
| `DB_USER` | Postgres user | `nagarajuchary` |
| `DB_PASSWORD` | Postgres password (empty for local trust auth) | *(empty)* |
| `DB_NAME` | database name | `offline_first_demo` |
| `PORT` | API port | `3001` |
| `CORS_ORIGIN` | allowed frontend origin(s), comma-separated | `http://localhost:5173` |

### Useful scripts

| Command | Does |
|---|---|
| `npm run migration:run` | apply migrations |
| `npm run migration:revert` | undo the last migration |
| `npm run seed` | wipe demo data and re-seed (resets versions to 1..6) |
| `npm run start:dev` | run the API with watch mode |

---

## 2. Frontend (`client/`)

```bash
cd client
npm install
npm run dev                   # app on http://localhost:5173
```

`client/.env` is optional — only needed if the backend isn't on the default URL:

| Key | Meaning | Default |
|---|---|---|
| `VITE_API_URL` | backend base URL | `http://localhost:3001` |

Open **http://localhost:5173**. On first load the app **bootstraps** (downloads the working
set) into IndexedDB; after that it only syncs deltas.

---

## 3. Try the offline flow (the whole point)

1. **Watch the indicator** turn green — **Synced**, `cursor v6`.
2. Tick **Simulate offline** (top-right). The indicator goes grey — **Offline**.
3. **Add a task** and **change a few statuses**. Notice:
   - the UI updates **instantly** (no spinner, no waiting),
   - a new task shows a **"new · not synced"** badge,
   - a **"N to sync"** pill counts your queued edits.
4. Reload the page (still offline) — **your edits are still there** (IndexedDB persistence).
5. Untick **Simulate offline**. Watch it go **Syncing… (N pending) → Synced**, the badges
   flip to real version numbers, and the cursor climbs.
6. Confirm it reached the server:
   ```bash
   psql -d offline_first_demo -c "SELECT title, status, version FROM tasks WHERE deleted_at IS NULL ORDER BY version;"
   ```

### Bonus: see a conflict (Last-Write-Wins)

Open the app in **two tabs**. Tick Simulate offline in both. Edit the **same** task's title
differently in each. Untick both. The **later** edit wins in both tabs — that's LWW.

---

## Where to read next

| You want to understand… | Read |
|---|---|
| The big picture, both sides | [`client/docs/00-overview.md`](client/docs/00-overview.md) |
| Why "write local first" | [`client/docs/01-local-first-principle.md`](client/docs/01-local-first-principle.md) |
| IndexedDB & the storage options | [`client/docs/02-local-stores.md`](client/docs/02-local-stores.md) |
| The queue, sync loop, timing, workers | [`client/docs/03-mutation-queue-and-sync-engine.md`](client/docs/03-mutation-queue-and-sync-engine.md) |
| Reactivity & what MobX is | [`client/docs/04-reactivity.md`](client/docs/04-reactivity.md) |
| LWW vs CRDT vs OT | [`client/docs/05-conflict-resolution.md`](client/docs/05-conflict-resolution.md) |
| Huge data / ElectricSQL / shapes | [`client/docs/06-scaling-huge-data.md`](client/docs/06-scaling-huge-data.md) |
| The sync protocol on the server | [`service/docs/01-sync-protocol.md`](service/docs/01-sync-protocol.md) |
| Idempotency, conflicts, tombstones | [`service/docs/02-idempotency-and-conflicts.md`](service/docs/02-idempotency-and-conflicts.md) |
| Schema & migrations | [`service/docs/03-database-and-migrations.md`](service/docs/03-database-and-migrations.md) |
