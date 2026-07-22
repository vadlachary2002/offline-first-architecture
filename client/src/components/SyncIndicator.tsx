import { useSyncStatus } from '../sync/useSyncStatus';
import { setSimulateOffline, syncNow } from '../sync/syncEngine';
import { useState } from 'react';

const LABELS: Record<string, string> = {
  offline: 'Offline — changes will sync later',
  syncing: 'Syncing…',
  synced: 'Synced',
  error: 'Sync error — retrying',
};

export function SyncIndicator() {
  const status = useSyncStatus();
  const [offline, setOffline] = useState(false);

  const toggleOffline = () => {
    const next = !offline;
    setOffline(next);
    setSimulateOffline(next);
  };

  const label =
    status.phase === 'syncing' && status.pendingCount > 0
      ? `Syncing… (${status.pendingCount} pending)`
      : LABELS[status.phase];

  return (
    <div className="sync-bar">
      <span className={`dot dot-${status.phase}`} />
      <span className="sync-label">{label}</span>
      {status.pendingCount > 0 && status.phase !== 'syncing' && (
        <span className="pending-pill">{status.pendingCount} to sync</span>
      )}
      <span className="cursor">cursor v{status.lastSyncedVersion}</span>
      <div className="spacer" />
      <button onClick={() => void syncNow()}>Sync now</button>
      <label className="offline-toggle">
        <input type="checkbox" checked={offline} onChange={toggleOffline} />
        Simulate offline
      </label>
    </div>
  );
}
