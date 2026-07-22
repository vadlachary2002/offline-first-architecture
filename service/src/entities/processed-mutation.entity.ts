import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

/* Idempotency ledger: one row per mutation the server has already applied.
   A retried push with the same mutationId is recognised and skipped. */
@Entity('processed_mutations')
export class ProcessedMutation {
  @PrimaryColumn('uuid', { name: 'mutation_id' })
  mutationId: string;

  @Column({ name: 'result_version', type: 'bigint' })
  resultVersion: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
