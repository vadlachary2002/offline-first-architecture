import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, IsNull } from 'typeorm';

import { MutationOp, TASK_VERSION_SEQUENCE, TaskStatus } from '../common/constants';
import { ProcessedMutation } from '../entities/processed-mutation.entity';
import { Task } from '../entities/task.entity';
import { MutationDto } from './dto/push.dto';
import { BootstrapResponse, PullResponse, PushResponse, PushResult, TaskDto } from './sync.types';

@Injectable()
export class SyncService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /* Initial load: the client's whole working set (all live tasks) + the cursor. */
  async bootstrap(): Promise<BootstrapResponse> {
    const tasks = await this.dataSource.getRepository(Task).find({
      where: { deletedAt: IsNull() },
      order: { version: 'ASC' },
    });
    return {
      tasks: tasks.map(toTaskDto),
      serverVersion: await this.currentServerVersion(),
    };
  }

  /* Delta: only rows changed since the client's cursor, tombstones included. */
  async pull(since: string): Promise<PullResponse> {
    const changes = await this.dataSource
      .getRepository(Task)
      .createQueryBuilder('task')
      .where('task.version > :since::bigint', { since: since || '0' })
      .orderBy('task.version', 'ASC')
      .getMany();
    return {
      changes: changes.map(toTaskDto),
      serverVersion: await this.currentServerVersion(),
    };
  }

  /* Apply a batch of client mutations; each is idempotent and conflict-checked. */
  async push(mutations: MutationDto[]): Promise<PushResponse> {
    const results: PushResult[] = [];
    for (const mutation of mutations) {
      results.push(await this.applyOne(mutation));
    }
    return { serverVersion: await this.currentServerVersion(), results };
  }

  private async applyOne(mutation: MutationDto): Promise<PushResult> {
    return this.dataSource.transaction(async (manager) => {
      const alreadyProcessed = await manager.findOne(ProcessedMutation, {
        where: { mutationId: mutation.mutationId },
      });
      if (alreadyProcessed) {
        return this.result(mutation.mutationId, 'skipped', await this.findTask(manager, mutation));
      }

      const outcome = await this.applyByOp(manager, mutation);
      await manager.insert(ProcessedMutation, {
        mutationId: mutation.mutationId,
        resultVersion: outcome.serverRow?.version ?? '0',
      });
      return outcome;
    });
  }

  private async applyByOp(manager: EntityManager, mutation: MutationDto): Promise<PushResult> {
    const id = String(mutation.payload.id);
    const incomingUpdatedAt = this.parseDate(mutation.payload.updatedAt) ?? new Date();
    const existing = await manager.findOne(Task, { where: { id } });

    /* Last-Write-Wins: an older edit loses to what the server already has. */
    if (existing && existing.updatedAt.getTime() > incomingUpdatedAt.getTime()) {
      return this.result(mutation.mutationId, 'conflict', toTaskDto(existing));
    }

    const nextVersion = await this.nextVersion(manager);

    if (mutation.op === MutationOp.Delete) {
      const row = existing ?? manager.create(Task, { id, title: '', description: '' });
      row.deletedAt = incomingUpdatedAt;
      row.updatedAt = incomingUpdatedAt;
      row.version = nextVersion;
      await manager.save(row);
      return this.result(mutation.mutationId, 'applied', toTaskDto(row));
    }

    const row = existing ?? manager.create(Task, { id });
    row.title = String(mutation.payload.title ?? row.title ?? '');
    row.description = String(mutation.payload.description ?? row.description ?? '');
    row.status = (mutation.payload.status as TaskStatus) ?? row.status ?? TaskStatus.Todo;
    row.assigneeId = (mutation.payload.assigneeId as string | null) ?? null;
    row.deletedAt = null;
    row.updatedAt = incomingUpdatedAt;
    row.version = nextVersion;
    await manager.save(row);
    return this.result(mutation.mutationId, 'applied', toTaskDto(row));
  }

  private async findTask(manager: EntityManager, mutation: MutationDto): Promise<TaskDto | null> {
    const id = mutation.payload?.id ? String(mutation.payload.id) : null;
    if (!id) return null;
    const row = await manager.findOne(Task, { where: { id } });
    return row ? toTaskDto(row) : null;
  }

  private async nextVersion(manager: EntityManager): Promise<string> {
    const rows = await manager.query(`SELECT nextval('${TASK_VERSION_SEQUENCE}') AS v`);
    return String(rows[0].v);
  }

  /* Highest version any row carries — the cursor a fresh client should hold. */
  private async currentServerVersion(): Promise<string> {
    const rows = await this.dataSource.query(`SELECT COALESCE(MAX(version), 0) AS v FROM tasks`);
    return String(rows[0].v);
  }

  private parseDate(value: unknown): Date | null {
    if (typeof value !== 'string' && !(value instanceof Date)) return null;
    const date = new Date(value as string);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  private result(mutationId: string, status: PushResult['status'], serverRow: TaskDto | null): PushResult {
    return { mutationId, status, serverRow };
  }
}

function toTaskDto(task: Task): TaskDto {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    assigneeId: task.assigneeId,
    version: String(task.version),
    updatedAt: task.updatedAt.toISOString(),
    deletedAt: task.deletedAt ? task.deletedAt.toISOString() : null,
  };
}
