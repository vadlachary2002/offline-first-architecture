import { useEffect, useState } from 'react';

import { api } from './api';
import { NewTaskForm } from './components/NewTaskForm';
import { SyncIndicator } from './components/SyncIndicator';
import { TaskBoard } from './components/TaskBoard';
import { initSync } from './sync/syncEngine';
import type { User } from './types';

export default function App() {
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    void initSync();
    api
      .getUsers()
      .then(setUsers)
      .catch(() => setUsers([]));
  }, []);

  return (
    <div className="app">
      <header>
        <h1>Offline-First Task Board</h1>
        <p className="subtitle">
          Every edit is written to IndexedDB first, then synced. Toggle “Simulate offline”, make
          changes, and watch them queue and drain.
        </p>
      </header>
      <SyncIndicator />
      <NewTaskForm users={users} />
      <TaskBoard users={users} />
    </div>
  );
}
