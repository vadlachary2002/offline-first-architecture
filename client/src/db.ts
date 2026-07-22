import Dexie, { type Table } from 'dexie';

import type { LocalTask, QueuedMutation } from './types';

/* The local database (IndexedDB under the hood). Three tables:
   - tasks:         the working set the UI reads from, updated optimistically
   - mutationQueue: durable list of edits not yet confirmed by the server
   - meta:          small key/value store, holds the delta cursor            */
export class OfflineDb extends Dexie {
  tasks!: Table<LocalTask, string>;
  mutationQueue!: Table<QueuedMutation, number>;
  meta!: Table<{ key: string; value: string }, string>;

  constructor() {
    super('offline-first-demo');
    this.version(1).stores({
      tasks: 'id, status, updatedAt',
      mutationQueue: '++seq, mutationId',
      meta: 'key',
    });
  }
}

export const db = new OfflineDb();

const LAST_SYNCED_VERSION = 'lastSyncedVersion';

export async function getLastSyncedVersion(): Promise<string | null> {
  const row = await db.meta.get(LAST_SYNCED_VERSION);
  return row?.value ?? null;
}

export async function setLastSyncedVersion(value: string): Promise<void> {
  await db.meta.put({ key: LAST_SYNCED_VERSION, value });
}
