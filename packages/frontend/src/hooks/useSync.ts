import { useState, useCallback } from 'react';
import type { SyncTarget, SyncBulkAction, SyncStatusResponse } from '@skillsmadness/shared';

interface UseSyncResult {
  syncing: boolean;
  error: string | null;
  syncStatus: SyncStatusResponse | null;
  fetchSyncStatus: () => Promise<void>;
  linkSkill: (skillId: string, targetDir: string, method?: 'symlink' | 'copy') => Promise<SyncTarget | null>;
  unlinkSkill: (skillId: string, targetDir: string) => Promise<boolean>;
  bulkSync: (actions: SyncBulkAction[]) => Promise<void>;
}

export function useSync(): UseSyncResult {
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatusResponse | null>(null);

  const fetchSyncStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/sync/status');
      if (!res.ok) throw new Error(`Sync status fetch failed: ${res.status}`);
      const data = await res.json() as SyncStatusResponse;
      setSyncStatus(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    }
  }, []);

  const linkSkill = useCallback(
    async (
      skillId: string,
      targetDir: string,
      method: 'symlink' | 'copy' = 'symlink'
    ): Promise<SyncTarget | null> => {
      setSyncing(true);
      setError(null);
      try {
        const res = await fetch('/api/sync/link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ skill_id: skillId, target_dir: targetDir, method }),
        });
        if (!res.ok) {
          const errData = await res.json() as { error: string };
          throw new Error(errData.error ?? `Link failed: ${res.status}`);
        }
        const data = await res.json() as { success: boolean; sync_target: SyncTarget };
        return data.sync_target;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        return null;
      } finally {
        setSyncing(false);
      }
    },
    []
  );

  const unlinkSkill = useCallback(
    async (skillId: string, targetDir: string): Promise<boolean> => {
      setSyncing(true);
      setError(null);
      try {
        const res = await fetch('/api/sync/unlink', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ skill_id: skillId, target_dir: targetDir }),
        });
        if (!res.ok) {
          const errData = await res.json() as { error: string };
          throw new Error(errData.error ?? `Unlink failed: ${res.status}`);
        }
        const data = await res.json() as { success: boolean };
        return data.success;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        return false;
      } finally {
        setSyncing(false);
      }
    },
    []
  );

  const bulkSync = useCallback(async (actions: SyncBulkAction[]): Promise<void> => {
    setSyncing(true);
    setError(null);
    try {
      const res = await fetch('/api/sync/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actions }),
      });
      if (!res.ok) {
        const errData = await res.json() as { error: string };
        throw new Error(errData.error ?? `Bulk sync failed: ${res.status}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setSyncing(false);
    }
  }, []);

  return { syncing, error, syncStatus, fetchSyncStatus, linkSkill, unlinkSkill, bulkSync };
}
