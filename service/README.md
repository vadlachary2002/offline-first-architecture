# service — offline-first backend (NestJS + TypeORM + Postgres)

The shared sync point: a versioned delta-sync API with idempotency, Last-Write-Wins, and
tombstones. Full explanations in [`docs/`](docs/00-overview.md).

## Run

```bash
cp .env.example .env          # set DB_USER / DB_PASSWORD
createdb offline_first_demo
npm install
npm run migration:run
npm run seed
npm run start:dev             # http://localhost:3001
```

See the root [`README.md`](../README.md) for env keys and the full walkthrough.

## API

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/sync/bootstrap` | initial working set + server version (new device) |
| `GET` | `/sync/pull?since=<v>` | delta: rows with `version > v` (tombstones included) |
| `POST` | `/sync/push` | apply queued client mutations (idempotent, LWW) |
| `GET` | `/users` | users, for the assignee dropdown |

## Layout

```
src/
  entities/            User, Task (+ sync columns), ProcessedMutation
  migrations/          CreateUsers, CreateTasksAndSync
  sync/                SyncController + SyncService (bootstrap / pull / push)
  users/               UsersController
  common/constants.ts  enums, sequence name, routes
  data-source.ts       TypeORM config shared by app + CLI
  seed.ts              demo data
docs/                  the "how & why" (read these)
```
