import { useLiveQuery } from 'dexie-react-hooks';

import { db } from '../db';
import type { LocalTask, TaskStatus, User } from '../types';
import { TaskCard } from './TaskCard';

const COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: 'todo', label: 'To do' },
  { status: 'in_progress', label: 'In progress' },
  { status: 'done', label: 'Done' },
];

export function TaskBoard({ users }: { users: User[] }) {
  /* Reads straight from IndexedDB and re-renders on any local change. */
  const tasks = useLiveQuery(() => db.tasks.orderBy('updatedAt').reverse().toArray(), [], []);

  const byStatus = (status: TaskStatus): LocalTask[] => tasks.filter((t) => t.status === status);

  return (
    <div className="board">
      {COLUMNS.map((col) => {
        const items = byStatus(col.status);
        return (
          <div className="column" key={col.status}>
            <div className="column-head">
              {col.label} <span className="count">{items.length}</span>
            </div>
            {items.map((task) => (
              <TaskCard key={task.id} task={task} users={users} />
            ))}
          </div>
        );
      })}
    </div>
  );
}
