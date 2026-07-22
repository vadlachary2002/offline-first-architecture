# Database & migrations

## The problem

Offline-first needs the database to carry a little extra bookkeeping on every row
(version, updated_at, tombstone) and a couple of support structures (a counter, an
idempotency ledger). We want that schema created reproducibly, not by hand.

## The solution

Plain **TypeORM migrations** — versioned SQL files that build the schema step by step,
tracked in a `migrations` table so each runs exactly once.

## Alternatives & packages

- **TypeORM migrations (what we use)** — matches a NestJS/TypeORM stack.
- **Prisma Migrate**, **Knex**, **Flyway**, **Liquibase** — same idea, other ecosystems.
- **`synchronize: true`** — TypeORM auto-syncs entities to tables. Convenient in a toy,
  **never** in production (it can drop data). We keep it `false`.

## What it internally depends on

- **Postgres** — the `pg` driver, a `SEQUENCE`, an `enum` type, a foreign key.
- **`pgcrypto`** extension for `gen_random_uuid()` (server-side user IDs).

## How it's implemented here

Two migrations in `src/migrations/`:

**`CreateUsers`** — the `users` table.

**`CreateTasksAndSync`** — the interesting one:

```sql
CREATE SEQUENCE tasks_version_seq START 1;      -- the global LSN
CREATE TYPE tasks_status_enum AS ENUM ('todo','in_progress','done');
CREATE TABLE tasks (
  id uuid PRIMARY KEY,          -- client-minted, so an offline task keeps its id
  title varchar NOT NULL,
  status tasks_status_enum NOT NULL DEFAULT 'todo',
  assignee_id uuid REFERENCES users(id) ON DELETE SET NULL,
  version bigint NOT NULL,      -- sync cursor
  updated_at timestamptz NOT NULL DEFAULT now(),  -- LWW tiebreaker
  deleted_at timestamptz        -- tombstone
);
CREATE INDEX idx_tasks_version ON tasks (version);
CREATE TABLE processed_mutations (mutation_id uuid PRIMARY KEY, ...);  -- idempotency
```

The **task id is a `PRIMARY KEY` you supply**, not a generated column. That's deliberate:
the client creates the UUID while offline, and the row keeps that same id once it syncs —
so there's never a "temp id → real id" swap.

### Commands

```bash
npm run migration:run        # apply migrations
npm run seed                 # wipe + insert 3 users and 6 sample tasks
npm run migration:revert     # undo the last migration
```

The seed (`src/seed.ts`) stamps each sample task with `nextval('tasks_version_seq')`,
exactly like a real write, so versions start at a clean 1..6.

## More

- `version` is `bigint`; over the wire it's a **string** so large numbers stay lossless
  in JSON.
- `updated_at` is `timestamptz` (UTC) — LWW comparisons must not depend on a timezone.
- The FK uses `ON DELETE SET NULL` so deleting a user doesn't cascade-destroy their tasks.
