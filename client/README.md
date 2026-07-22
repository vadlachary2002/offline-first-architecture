# client — offline-first frontend (React + Vite + Dexie)

Local-first task board: writes go to IndexedDB first, a background engine syncs them.
Full explanations in [`docs/`](docs/00-overview.md).

## Run

```bash
npm install
npm run dev        # http://localhost:5173  (backend must be running on :3001)
```

Optional `client/.env`: `VITE_API_URL=http://localhost:3001`.

## Layout

```
src/
  db.ts                    Dexie schema: tasks, mutationQueue, meta (IndexedDB)
  api.ts                   fetch wrappers for the sync endpoints
  types.ts                 shared types
  sync/
    syncEngine.ts          the core: local-first writes + push/pull loop
    actions.ts             createTask / updateTask / changeStatus / deleteTask
    useSyncStatus.ts       React hook over the engine's status
  components/
    SyncIndicator.tsx      Offline / Syncing / Synced + simulate-offline toggle
    NewTaskForm.tsx        add a task
    TaskBoard.tsx          columns; reads IndexedDB via useLiveQuery
    TaskCard.tsx           one task: edit title, change status, delete
docs/                      the "how & why" (read these)
```

## Inspect the local store

Browser DevTools → **Application → IndexedDB → `offline-first-demo`**. You'll see the
`tasks`, `mutationQueue`, and `meta` tables update live as you use the app.
