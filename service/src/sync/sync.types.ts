import { TaskStatus } from '../common/constants';

/* The wire shape of a task — version/timestamps as strings so JSON is lossless. */
export interface TaskDto {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  assigneeId: string | null;
  version: string;
  updatedAt: string;
  deletedAt: string | null;
}

export type PushResultStatus = 'applied' | 'skipped' | 'conflict';

export interface PushResult {
  mutationId: string;
  status: PushResultStatus;
  serverRow: TaskDto | null;
}

export interface BootstrapResponse {
  tasks: TaskDto[];
  serverVersion: string;
}

export interface PullResponse {
  changes: TaskDto[];
  serverVersion: string;
}

export interface PushResponse {
  serverVersion: string;
  results: PushResult[];
}
