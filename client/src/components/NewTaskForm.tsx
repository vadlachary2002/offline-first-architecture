import { useState } from 'react';

import { createTask } from '../sync/actions';
import type { User } from '../types';

export function NewTaskForm({ users }: { users: User[] }) {
  const [title, setTitle] = useState('');
  const [assigneeId, setAssigneeId] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    void createTask(trimmed, assigneeId || null);
    setTitle('');
    setAssigneeId('');
  };

  return (
    <form className="new-task" onSubmit={submit}>
      <input
        placeholder="Add a task… (works offline)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
        <option value="">Unassigned</option>
        {users.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name}
          </option>
        ))}
      </select>
      <button type="submit">Add</button>
    </form>
  );
}
