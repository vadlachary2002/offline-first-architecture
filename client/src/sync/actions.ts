import { db } from '../db';
import type { LocalTask, TaskStatus } from '../types';
import { applyLocalMutation } from './syncEngine';

/* Task-level helpers. Each builds the next local state and hands it to the
   engine, which applies it locally first and queues it for sync. */

export async function createTask(title: string, assigneeId: string | null): Promise<void> {
  const now = new Date().toISOString();
  const task: LocalTask = {
    id: crypto.randomUUID(),
    title,
    description: '',
    status: 'todo',
    assigneeId,
    version: '0',
    updatedAt: now,
    deletedAt: null,
  };
  await applyLocalMutation('create', task);
}

export async function updateTask(id: string, patch: Partial<LocalTask>): Promise<void> {
  const existing = await db.tasks.get(id);
  if (!existing) return;
  const updated: LocalTask = { ...existing, ...patch, updatedAt: new Date().toISOString() };
  await applyLocalMutation('update', updated);
}

export function changeStatus(id: string, status: TaskStatus): Promise<void> {
  return updateTask(id, { status });
}

export async function deleteTask(id: string): Promise<void> {
  const existing = await db.tasks.get(id);
  if (!existing) return;
  await applyLocalMutation('delete', {
    id,
    version: existing.version,
    updatedAt: new Date().toISOString(),
  });
}
