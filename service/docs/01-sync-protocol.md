# The sync protocol (versioning + delta pull + push)

## The problem

Two devices (or one device that was offline) need to end up with the same data as
the server, **without** re-downloading the whole database every time. So we need a
cheap way to answer: *"what has changed since the last time I synced?"*

## The solution

Give every change a **monotonically increasing version number** (a "logical sequence
number", LSN). The client remembers the highest version it has seen. To catch up it
just asks: *"give me every row with version greater than mine."* That is a **delta
sync**.

Three endpoints implement it:

- **`GET /sync/bootstrap`** — first load on a brand-new device: the whole working set + the current server version.
- **`GET /sync/pull?since=<v>`** — the delta: only rows with `version > v` (tombstones included), + the new server version.
- **`POST /sync/push`** — the client sends its queued offline edits up.

## Alternatives & packages

- **Version counter (what we use)** — one global sequence. Simple, exact ordering.
- **`updated_at` timestamps** — easy, but clock skew and equal timestamps make "since" queries unreliable.
- **Change-log / outbox table** — append a row per change; robust, more moving parts.
- **Postgres logical replication (WAL)** — what **ElectricSQL** / **PowerSync** read internally to get changes for free.
- Full engines that give you this protocol out of the box: **Replicache**, **ElectricSQL**, **PowerSync**, **Zero**, **RxDB replication**.

## What it internally depends on

- A **Postgres SEQUENCE** (`tasks_version_seq`) — the atomic global counter.
- An **index on `version`** so `WHERE version > :since ORDER BY version` stays fast.
- The client storing a **cursor** (`lastSyncedVersion`) between sessions.

## How it's implemented here

Every task write claims the next number:

```sql
SELECT nextval('tasks_version_seq');   -- e.g. 7
-- then: UPDATE tasks SET version = 7, ... WHERE id = ...
```

Pull is one query (`src/sync/sync.service.ts`):

```ts
this.tasks.createQueryBuilder('task')
  .where('task.version > :since::bigint', { since })
  .orderBy('task.version', 'ASC')
  .getMany();
```

`serverVersion` returned to the client is `MAX(version)` across all rows (including
tombstones), so the next pull's cursor never skips a delete.

## More

- The version is **per change, not per row** — editing the same task twice gives it two
  different versions over time; only the latest is stored, but its number keeps climbing.
- `bootstrap` excludes deleted rows (you don't need tombstones you've never seen);
  `pull` includes them (you already have the row and must be told it's gone).
- At scale you would **not** send the whole table in bootstrap — you'd send a filtered
  subset ("shape"). See [`../../client/docs/06-scaling-huge-data.md`](../../client/docs/06-scaling-huge-data.md).
