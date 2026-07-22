import { randomUUID } from 'crypto';

import { TASK_VERSION_SEQUENCE, TaskStatus } from './common/constants';
import dataSource from './data-source';
import { Task } from './entities/task.entity';
import { User } from './entities/user.entity';

/* Wipes the demo data and re-seeds a few users + sample tasks.
   Every task gets a fresh version from the sequence, just like a real write. */
async function seed() {
  await dataSource.initialize();

  await dataSource.query(`TRUNCATE "processed_mutations", "tasks", "users" RESTART IDENTITY CASCADE`);
  await dataSource.query(`ALTER SEQUENCE "${TASK_VERSION_SEQUENCE}" RESTART WITH 1`);

  const users = await dataSource.getRepository(User).save([
    { name: 'Ada Lovelace', email: 'ada@example.com' },
    { name: 'Alan Turing', email: 'alan@example.com' },
    { name: 'Grace Hopper', email: 'grace@example.com' },
  ]);

  const sampleTasks = [
    { title: 'Set up local IndexedDB store', status: TaskStatus.Done, assignee: users[0] },
    { title: 'Build the mutation queue', status: TaskStatus.Done, assignee: users[1] },
    { title: 'Implement delta pull', status: TaskStatus.InProgress, assignee: users[0] },
    { title: 'Add the sync indicator', status: TaskStatus.InProgress, assignee: users[2] },
    { title: 'Write conflict-resolution docs', status: TaskStatus.Todo, assignee: users[1] },
    { title: 'Try the offline demo end to end', status: TaskStatus.Todo, assignee: null },
  ];

  const repo = dataSource.getRepository(Task);
  for (const sample of sampleTasks) {
    const [{ v }] = await dataSource.query(`SELECT nextval('${TASK_VERSION_SEQUENCE}') AS v`);
    await repo.save(
      repo.create({
        id: randomUUID(),
        title: sample.title,
        description: '',
        status: sample.status,
        assigneeId: sample.assignee?.id ?? null,
        version: String(v),
        updatedAt: new Date(),
        deletedAt: null,
      }),
    );
  }

  console.log(`Seeded ${users.length} users and ${sampleTasks.length} tasks.`);
  await dataSource.destroy();
}

seed().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
