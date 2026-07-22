import type { LocalTask, QueuedMutation, User } from './types';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

export interface BootstrapResponse {
  tasks: LocalTask[];
  serverVersion: string;
}

export interface PullResponse {
  changes: LocalTask[];
  serverVersion: string;
}

export interface PushResult {
  mutationId: string;
  status: 'applied' | 'skipped' | 'conflict';
  serverRow: LocalTask | null;
}

export interface PushResponse {
  serverVersion: string;
  results: PushResult[];
}

export const api = {
  bootstrap: () => getJson<BootstrapResponse>('/sync/bootstrap'),

  pull: (since: string) => getJson<PullResponse>(`/sync/pull?since=${encodeURIComponent(since)}`),

  push: (mutations: QueuedMutation[]) =>
    postJson<PushResponse>('/sync/push', {
      mutations: mutations.map((m) => ({
        mutationId: m.mutationId,
        entity: m.entity,
        op: m.op,
        payload: m.payload,
        baseVersion: m.baseVersion,
      })),
    }),

  getUsers: () => getJson<User[]>('/users'),
};

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(BASE_URL + path);
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(BASE_URL + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`POST ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}
