import { useSyncExternalStore } from 'react';

import type { SyncStatus } from '../types';
import { getStatus, subscribeToStatus } from './syncEngine';

/* Re-renders the component whenever the engine's sync status changes. */
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(subscribeToStatus, getStatus);
}
