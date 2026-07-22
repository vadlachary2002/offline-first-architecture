import { Column, Entity, PrimaryColumn } from 'typeorm';

import { TaskStatus } from '../common/constants';

/* The id is a PrimaryColumn (not generated) so the client can mint the UUID
   offline and the row keeps that same id once it syncs to the server. */
@Entity('tasks')
export class Task {
  @PrimaryColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column({ type: 'text', default: '' })
  description: string;

  @Column({ type: 'enum', enum: TaskStatus, default: TaskStatus.Todo })
  status: TaskStatus;

  @Column({ name: 'assignee_id', type: 'uuid', nullable: true })
  assigneeId: string | null;

  /* --- sync columns --- */

  /* Monotonic version from tasks_version_seq; the delta cursor clients pull against. */
  @Column({ type: 'bigint' })
  version: string;

  /* Wall-clock of the last write — the tiebreaker for Last-Write-Wins. */
  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  /* Tombstone: set instead of physically deleting, so peers learn the row is gone. */
  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
