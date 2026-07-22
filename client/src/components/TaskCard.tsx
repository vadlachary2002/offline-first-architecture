import { useState } from 'react';

import { changeStatus, deleteTask, updateTask } from '../sync/actions';
import type { LocalTask, TaskStatus, User } from '../types';

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  todo: 'in_progress',
  in_progress: 'done',
  done: 'todo',
};

export function TaskCard({ task, users }: { task: LocalTask; users: User[] }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);

  const assignee = users.find((u) => u.id === task.assigneeId);
  const isUnsynced = task.version === '0';

  const saveTitle = () => {
    const trimmed = title.trim();
    if (trimmed && trimmed !== task.title) void updateTask(task.id, { title: trimmed });
    setEditing(false);
  };

  return (
    <div className="card">
      <div className="card-top">
        {editing ? (
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => e.key === 'Enter' && saveTitle()}
          />
        ) : (
          <span className="card-title" onClick={() => setEditing(true)}>
            {task.title}
          </span>
        )}
        <button className="icon" title="Delete" onClick={() => void deleteTask(task.id)}>
          ×
        </button>
      </div>
      <div className="card-meta">
        <span className="assignee">{assignee ? assignee.name : 'Unassigned'}</span>
        {isUnsynced ? (
          <span className="badge badge-new">new · not synced</span>
        ) : (
          <span className="badge">v{task.version}</span>
        )}
      </div>
      <button className="status-btn" onClick={() => void changeStatus(task.id, NEXT_STATUS[task.status])}>
        move to {NEXT_STATUS[task.status].replace('_', ' ')}
      </button>
    </div>
  );
}
