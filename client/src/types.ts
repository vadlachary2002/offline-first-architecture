export type TaskStatus = 'todo' | 'in_progress' | 'done';

export type MutationOp = 'create' | 'update' | 'delete';

/* A task as it lives in the local IndexedDB store (the client's source of truth). */
export interface LocalTask {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  assigneeId: string | null;
  /* Server version; '0' means "created locally, never synced yet". */
  version: string;
  updatedAt: string;
  deletedAt: string | null;
}

/* What a mutation carries: a full task (create/update) or at least an id (delete). */
export type MutationPayload = Partial<LocalTask> & { id: string };

/* One pending offline edit, waiting in the durable queue to be pushed. */
export interface QueuedMutation {
  seq?: number;
  mutationId: string;
  entity: 'task';
  op: MutationOp;
  payload: MutationPayload;
  baseVersion: string | null;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
}

export type SyncPhase = 'offline' | 'syncing' | 'synced' | 'error';

export interface SyncStatus {
  phase: SyncPhase;
  pendingCount: number;
  lastSyncedVersion: string;
  lastError: string | null;
}
