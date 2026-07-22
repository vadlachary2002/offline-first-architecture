import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTasksAndSync1721600100000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    /* The global monotonic counter that stamps every task write (our LSN). */
    await queryRunner.query(`CREATE SEQUENCE IF NOT EXISTS "tasks_version_seq" START 1`);

    await queryRunner.query(`
      CREATE TYPE "tasks_status_enum" AS ENUM ('todo', 'in_progress', 'done')
    `);

    await queryRunner.query(`
      CREATE TABLE "tasks" (
        "id" uuid NOT NULL,
        "title" varchar NOT NULL,
        "description" text NOT NULL DEFAULT '',
        "status" "tasks_status_enum" NOT NULL DEFAULT 'todo',
        "assignee_id" uuid,
        "version" bigint NOT NULL,
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "pk_tasks_id" PRIMARY KEY ("id"),
        CONSTRAINT "fk_tasks_assignee" FOREIGN KEY ("assignee_id")
          REFERENCES "users" ("id") ON DELETE SET NULL
      )
    `);

    /* Delta pulls are WHERE version > :since ORDER BY version — index it. */
    await queryRunner.query(`CREATE INDEX "idx_tasks_version" ON "tasks" ("version")`);

    await queryRunner.query(`
      CREATE TABLE "processed_mutations" (
        "mutation_id" uuid NOT NULL,
        "result_version" bigint NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "pk_processed_mutations" PRIMARY KEY ("mutation_id")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "processed_mutations"`);
    await queryRunner.query(`DROP INDEX "idx_tasks_version"`);
    await queryRunner.query(`DROP TABLE "tasks"`);
    await queryRunner.query(`DROP TYPE "tasks_status_enum"`);
    await queryRunner.query(`DROP SEQUENCE "tasks_version_seq"`);
  }
}
