import React from 'react';
import type { SyncStatusResponse, SyncBulkAction } from '@skillsmadness/shared';

interface SyncActionsProps {
  syncStatus: SyncStatusResponse | null;
  onBulkSync: (actions: SyncBulkAction[]) => Promise<void>;
  syncing: boolean;
  onRefresh: () => void;
}

export const SyncActions: React.FC<SyncActionsProps> = ({
  syncStatus,
  onBulkSync,
  syncing,
  onRefresh,
}) => {
  const handleLinkAllMissing = async () => {
    if (!syncStatus) return;
    const actions: SyncBulkAction[] = [];
    for (const skillEntry of syncStatus.skills) {
      for (const target of skillEntry.targets) {
        if (target.status === 'missing') {
          actions.push({
            skill_id: skillEntry.skill_id,
            target_dir: target.target_dir,
            action: 'link',
            method: 'symlink',
          });
        }
      }
    }
    if (actions.length === 0) return;
    await onBulkSync(actions);
    onRefresh();
  };

  const handleUnlinkAllOrphaned = async () => {
    if (!syncStatus) return;
    const actions: SyncBulkAction[] = [];
    for (const skillEntry of syncStatus.skills) {
      for (const target of skillEntry.targets) {
        if (target.status === 'orphaned') {
          actions.push({
            skill_id: skillEntry.skill_id,
            target_dir: target.target_dir,
            action: 'unlink',
          });
        }
      }
    }
    if (actions.length === 0) return;
    await onBulkSync(actions);
    onRefresh();
  };

  // Compute counts
  const missingCount = syncStatus
    ? syncStatus.skills.flatMap((s) => s.targets).filter((t) => t.status === 'missing').length
    : 0;
  const orphanedCount = syncStatus
    ? syncStatus.skills.flatMap((s) => s.targets).filter((t) => t.status === 'orphaned').length
    : 0;

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={handleLinkAllMissing}
        disabled={syncing || missingCount === 0}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#10b981]/10 text-[#10b981] border border-[#10b981]/30 hover:bg-[#10b981]/20 transition-colors disabled:opacity-40"
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
          <path d="M6 1v10M1 6h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
        </svg>
        Link All Missing
        {missingCount > 0 && (
          <span className="bg-[#10b981]/30 px-1.5 rounded-full text-[10px]">
            {missingCount}
          </span>
        )}
      </button>

      <button
        onClick={handleUnlinkAllOrphaned}
        disabled={syncing || orphanedCount === 0}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#8b5cf6]/10 text-[#8b5cf6] border border-[#8b5cf6]/30 hover:bg-[#8b5cf6]/20 transition-colors disabled:opacity-40"
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
          <path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
        </svg>
        Unlink All Orphaned
        {orphanedCount > 0 && (
          <span className="bg-[#8b5cf6]/30 px-1.5 rounded-full text-[10px]">
            {orphanedCount}
          </span>
        )}
      </button>
    </div>
  );
};
