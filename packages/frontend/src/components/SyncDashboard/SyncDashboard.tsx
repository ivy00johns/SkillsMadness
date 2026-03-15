import React, { useEffect, useState, useCallback } from 'react';
import type { Source, SyncStatusResponse, SyncBulkAction } from '@skillsmadness/shared';
import { SourceCard } from './SourceCard';
import { SyncActions } from './SyncActions';

interface SyncDashboardProps {
  onBulkSync: (actions: SyncBulkAction[]) => Promise<void>;
  syncing: boolean;
  onSkillClick: (skillId: string) => void;
}

const SYNC_COLORS: Record<string, string> = {
  synced: '#10b981',
  stale: '#f59e0b',
  missing: '#ef4444',
  orphaned: '#8b5cf6',
  conflict: '#f97316',
};

export const SyncDashboard: React.FC<SyncDashboardProps> = ({
  onBulkSync,
  syncing,
  onSkillClick,
}) => {
  const [sources, setSources] = useState<Source[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [scanningId, setScanningId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [sourcesRes, statusRes] = await Promise.all([
        fetch('/api/sources'),
        fetch('/api/sync/status'),
      ]);
      if (sourcesRes.ok) {
        const data = await sourcesRes.json() as { sources: Source[] };
        setSources(data.sources);
      }
      if (statusRes.ok) {
        const data = await statusRes.json() as SyncStatusResponse;
        setSyncStatus(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleToggleEnabled = useCallback((id: string, enabled: boolean) => {
    setSources((prev) => prev.map((s) => (s.id === id ? { ...s, enabled } : s)));
  }, []);

  const handleScan = useCallback(async (sourceId: string) => {
    setScanningId(sourceId);
    try {
      await fetch(`/api/sources/${sourceId}/scan`, { method: 'POST' });
      await fetchData();
    } finally {
      setScanningId(null);
    }
  }, [fetchData]);

  // Overall sync health
  const allTargets = syncStatus?.targets ?? [];
  const totalAcrossTargets = allTargets.reduce((sum, t) => sum + t.total, 0);
  const syncedAcrossTargets = allTargets.reduce((sum, t) => sum + t.synced, 0);
  const healthPct = totalAcrossTargets > 0
    ? Math.round((syncedAcrossTargets / totalAcrossTargets) * 100)
    : 0;

  const healthColor =
    healthPct >= 80 ? '#10b981' : healthPct >= 50 ? '#f59e0b' : '#ef4444';

  // Get unique target dirs from syncStatus
  const targetDirs = allTargets.map((t) => t.dir);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Top: Health bar + Bulk actions */}
      <div className="px-6 py-4 border-b border-[#2a2a4a] flex-shrink-0 flex flex-col gap-3">
        {/* Overall health */}
        <div className="flex items-center gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-semibold text-[#64748b] uppercase tracking-wider">
                Overall Sync Health
              </span>
              <span
                className="text-sm font-bold"
                style={{ color: healthColor }}
              >
                {healthPct}%
              </span>
            </div>
            <div className="sync-health-bar w-64">
              <div
                className="sync-health-fill"
                style={{
                  width: `${healthPct}%`,
                  backgroundColor: healthColor,
                }}
              />
            </div>
            <div className="flex gap-3 text-xs text-[#64748b] mt-1">
              {allTargets.map((t) => (
                <span key={t.dir} title={t.dir}>
                  <span className="text-[#e2e8f0]">{t.synced}</span>/{t.total} synced in{' '}
                  {t.tool}
                </span>
              ))}
            </div>
          </div>

          <div className="ml-auto">
            <SyncActions
              syncStatus={syncStatus}
              onBulkSync={onBulkSync}
              syncing={syncing}
              onRefresh={fetchData}
            />
          </div>
        </div>
      </div>

      {/* Main two-column layout */}
      <div className="flex-1 overflow-hidden flex">
        {/* Left: Source cards */}
        <div className="w-72 flex-shrink-0 border-r border-[#2a2a4a] overflow-y-auto p-4 flex flex-col gap-3">
          <h3 className="text-xs font-semibold text-[#64748b] uppercase tracking-wider">
            Sources ({sources.length})
          </h3>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-5 h-5 border-2 border-[#4a9eff] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : sources.length === 0 ? (
            <p className="text-sm text-[#64748b] text-center py-8">No sources configured</p>
          ) : (
            sources.map((source) => (
              <SourceCard
                key={source.id}
                source={source}
                onToggleEnabled={handleToggleEnabled}
                onScan={handleScan}
                scanning={scanningId === source.id}
              />
            ))
          )}
        </div>

        {/* Right: Sync matrix */}
        <div className="flex-1 overflow-auto p-4">
          <h3 className="text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-3">
            Sync Matrix
          </h3>

          {!syncStatus || syncStatus.skills.length === 0 ? (
            <div className="flex items-center justify-center py-16">
              <p className="text-sm text-[#64748b]">
                {loading ? 'Loading...' : 'No sync data available'}
              </p>
            </div>
          ) : (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#2a2a4a]">
                  <th className="pb-2 pr-4 text-xs font-semibold text-[#64748b] uppercase tracking-wider">
                    Skill
                  </th>
                  {targetDirs.map((dir) => (
                    <th
                      key={dir}
                      className="pb-2 px-2 text-xs font-semibold text-[#64748b] uppercase tracking-wider text-center"
                      title={dir}
                    >
                      <span className="font-mono text-[10px]">
                        {dir.split('/').slice(-2).join('/')}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {syncStatus.skills.map((skillEntry) => (
                  <tr
                    key={skillEntry.skill_id}
                    className="border-b border-[#2a2a4a]/50 hover:bg-[#1a1a35] cursor-pointer"
                    onClick={() => onSkillClick(skillEntry.skill_id)}
                  >
                    <td className="py-2 pr-4">
                      <span className="text-sm text-[#e2e8f0]">{skillEntry.name}</span>
                    </td>
                    {targetDirs.map((dir) => {
                      const target = skillEntry.targets.find((t) => t.target_dir === dir);
                      if (!target) {
                        return (
                          <td key={dir} className="py-2 px-2 text-center">
                            <span className="text-[#64748b] text-xs">—</span>
                          </td>
                        );
                      }
                      return (
                        <td key={dir} className="py-2 px-2 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{
                                backgroundColor: SYNC_COLORS[target.status] ?? '#64748b',
                              }}
                              title={target.status}
                            />
                            <span
                              className="text-[10px] font-medium"
                              style={{
                                color: SYNC_COLORS[target.status] ?? '#64748b',
                              }}
                            >
                              {target.status}
                            </span>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
