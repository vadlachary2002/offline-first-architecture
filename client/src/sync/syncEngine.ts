import { api } from '../api';
import { db, getLastSyncedVersion, setLastSyncedVersion } from '../db';
import type { LocalTask, MutationOp, MutationPayload, QueuedMutation, SyncPhase, SyncStatus } from '../types';

/* ------------------------------------------------------------------ *
 * The sync engine: the only thing that talks to the network.
 *
 * Rule it never breaks: writes go to the LOCAL store first, then a
 * durable queue, then get pushed in the background. The UI never waits
 * on the network, online or offline.
 * ------------------------------------------------------------------ */

const DEBOUNCE_MS = 300;
const INTERVAL_MS = 15_000;
const BASE_BACKOFF_MS = 1_000;
const MAX_BACKOFF_MS = 30_000;

let isSyncing = false;
let simulateOffline = false;
let backoffMs = BASE_BACKOFF_MS;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let backoffTimer: ReturnType<typeof setTimeout> | null = null;

let status: SyncStatus = {
  phase: 'synced',
  pendingCount: 0,
  lastSyncedVersion: '0',
  lastError: null,
};

const subscribers = new Set<() => void>();

/* ---- reactive status (consumed via useSyncExternalStore) ---- */

export function subscribeToStatus(cb: () => void): () => void {
  subscribers.add(cb);
  return () => subscribers.delete(cb);
}

export function getStatus(): SyncStatus {
  return status;
}

function setStatus(patch: Partial<SyncStatus>): void {
  status = { ...status, ...patch };
  subscribers.forEach((cb) => cb());
}

function isEffectivelyOffline(): boolean {
  return simulateOffline || !navigator.onLine;
}

async function refreshDerivedStatus(phase?: SyncPhase): Promise<void> {
  const pendingCount = await db.mutationQueue.count();
  const lastSyncedVersion = (await getLastSyncedVersion()) ?? '0';
  const resolvedPhase =
    phase ?? (isEffectivelyOffline() ? 'offline' : pendingCount > 0 ? 'syncing' : 'synced');
  setStatus({ pendingCount, lastSyncedVersion, phase: resolvedPhase });
}

/* ---- public: bootstrap + wire up triggers ---- */

export async function initSync(): Promise<void> {
  await bootstrapIfNeeded();

  window.addEventListener('online', () => void syncNow());
  window.addEventListener('offline', () => void refreshDerivedStatus('offline'));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow();
  });
  setInterval(() => void syncNow(), INTERVAL_MS);

  await refreshDerivedStatus();
  void syncNow();
}

/* Initial full replication of the working set (only on a brand-new device). */
async function bootstrapIfNeeded(): Promise<void> {
  if ((await getLastSyncedVersion()) !== null) return;
  if (isEffectivelyOffline()) return;
  try {
    const res = await api.bootstrap();
    await db.transaction('rw', db.tasks, async () => {
      await db.tasks.clear();
      await db.tasks.bulkPut(res.tasks);
    });
    await setLastSyncedVersion(res.serverVersion);
  } catch {
    /* Stay local; the normal sync loop will fill the store when reachable. */
  }
}

/* ---- public: local-first writes ---- */

export async function applyLocalMutation(op: MutationOp, payload: MutationPayload): Promise<void> {
  const mutation: QueuedMutation = {
    mutationId: crypto.randomUUID(),
    entity: 'task',
    op,
    payload,
    baseVersion: payload.version ?? null,
    createdAt: new Date().toISOString(),
  };

  await db.transaction('rw', db.tasks, db.mutationQueue, async () => {
    if (op === 'delete') {
      await db.tasks.delete(payload.id);
    } else {
      await db.tasks.put(payload as LocalTask);
    }
    await db.mutationQueue.add(mutation);
  });

  await refreshDerivedStatus();
  scheduleSync();
}

export function setSimulateOffline(value: boolean): void {
  simulateOffline = value;
  if (value) {
    void refreshDerivedStatus('offline');
  } else {
    void syncNow();
  }
}

export function scheduleSync(): void {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => void syncNow(), DEBOUNCE_MS);
}

/* ---- the sync loop: PUSH the queue, then PULL the delta ---- */

export async function syncNow(): Promise<void> {
  if (isEffectivelyOffline()) {
    await refreshDerivedStatus('offline');
    return;
  }
  if (isSyncing) return;

  isSyncing = true;
  setStatus({ phase: 'syncing' });
  try {
    await pushQueue();
    await pullDelta();
    backoffMs = BASE_BACKOFF_MS;
    setStatus({ lastError: null });
    await refreshDerivedStatus(isEffectivelyOffline() ? 'offline' : 'synced');
  } catch (error) {
    setStatus({ phase: 'error', lastError: String(error) });
    scheduleBackoffRetry();
  } finally {
    isSyncing = false;
  }
}

async function pushQueue(): Promise<void> {
  const pending = await db.mutationQueue.orderBy('seq').toArray();
  if (pending.length === 0) return;

  const res = await api.push(pending);

  await db.transaction('rw', db.tasks, db.mutationQueue, async () => {
    for (const result of res.results) {
      if (result.serverRow) await applyServerRow(result.serverRow);
    }
    const pushedIds = pending.map((m) => m.mutationId);
    const keys = await db.mutationQueue.where('mutationId').anyOf(pushedIds).primaryKeys();
    await db.mutationQueue.bulkDelete(keys);
  });
}

async function pullDelta(): Promise<void> {
  const since = (await getLastSyncedVersion()) ?? '0';
  const res = await api.pull(since);
  await db.transaction('rw', db.tasks, async () => {
    for (const row of res.changes) await applyServerRow(row);
  });
  await setLastSyncedVersion(res.serverVersion);
}

/* Server is authoritative: a tombstone removes the local row, else upsert it. */
async function applyServerRow(row: LocalTask): Promise<void> {
  if (row.deletedAt) {
    await db.tasks.delete(row.id);
  } else {
    await db.tasks.put(row);
  }
}

function scheduleBackoffRetry(): void {
  if (backoffTimer) clearTimeout(backoffTimer);
  backoffTimer = setTimeout(() => void syncNow(), backoffMs);
  backoffMs = Math.min(backoffMs * 2, MAX_BACKOFF_MS);
}
