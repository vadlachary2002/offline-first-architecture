/* Shared discriminators and names — no magic strings scattered across files. */

export enum TaskStatus {
  Todo = 'todo',
  InProgress = 'in_progress',
  Done = 'done',
}

export enum MutationOp {
  Create = 'create',
  Update = 'update',
  Delete = 'delete',
}

/* Global monotonic counter (our "LSN") that stamps every task write. */
export const TASK_VERSION_SEQUENCE = 'tasks_version_seq';

export const ROUTES = {
  sync: 'sync',
  bootstrap: 'bootstrap',
  pull: 'pull',
  push: 'push',
  users: 'users',
} as const;
