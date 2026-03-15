import React from 'react';
import type { Skill, SyncTarget } from '@skillsmadness/shared';

interface SyncStatusProps {
  skill: Skill;
  onLink: (skillId: string, targetDir: string) => void;
  onUnlink: (skillId: string, targetDir: string) => void;
  syncing: boolean;
}

const STATUS_COLORS: Record<string, string> = {
  synced: '#10b981',
  stale: '#f59e0b',
  missing: '#ef4444',
  orphaned: '#8b5cf6',
  conflict: '#f97316',
};

const STATUS_LABELS: Record<string, string> = {
  synced: 'Synced',
  stale: 'Stale',
  missing: 'Missing',
  orphaned: 'Orphaned',
  conflict: 'Conflict',
};

interface SyncTargetRowProps {
  target: SyncTarget;
  skillId: string;
  onLink: (skillId: string, targetDir: string) => void;
  onUnlink: (skillId: string, targetDir: string) => void;
  syncing: boolean;
}

const SyncTargetRow: React.FC<SyncTargetRowProps> = ({
  target,
  skillId,
  onLink,
  onUnlink,
  syncing,
}) => {
  const color = STATUS_COLORS[target.status] ?? '#64748b';
  const label = STATUS_LABELS[target.status] ?? target.status;
  const canLink = target.status === 'missing' || target.status === 'stale';
  const canUnlink = target.status === 'synced' || target.status === 'orphaned' || target.status === 'conflict';

  return (
    <div className="bg-[#0a0a1a] rounded-lg p-3 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2 h-2 rounded-full flex-shrink-0"
            style={{ backgroundColor: color }}
          />
          <span className="text-xs font-semibold" style={{ color }}>
            {label}
          </span>
          <span className="text-xs text-[#64748b] bg-[#1a1a35] px-1.5 py-0.5 rounded">
            {target.tool}
          </span>
        </div>
        <div className="flex gap-1 flex-shrink-0">
          {canLink && (
            <button
              onClick={() => onLink(skillId, target.target_dir)}
              disabled={syncing}
              className="text-xs px-2 py-1 rounded bg-[#10b981]/20 text-[#10b981] hover:bg-[#10b981]/30 border border-[#10b981]/30 transition-colors disabled:opacity-50"
            >
              Link
            </button>
          )}
          {canUnlink && (
            <button
              onClick={() => onUnlink(skillId, target.target_dir)}
              disabled={syncing}
              className="text-xs px-2 py-1 rounded bg-[#ef4444]/20 text-[#ef4444] hover:bg-[#ef4444]/30 border border-[#ef4444]/30 transition-colors disabled:opacity-50"
            >
              Unlink
            </button>
          )}
        </div>
      </div>
      <p
        className="text-xs font-mono text-[#64748b] truncate"
        title={target.target_dir}
      >
        {target.target_dir}
      </p>
      {target.target_path && (
        <p
          className="text-xs font-mono text-[#64748b]/70 truncate"
          title={target.target_path}
        >
          → {target.target_path}
        </p>
      )}
      {target.link_type && (
        <span className="text-[10px] text-[#64748b]">{target.link_type}</span>
      )}
    </div>
  );
};

export const SyncStatus: React.FC<SyncStatusProps> = ({
  skill,
  onLink,
  onUnlink,
  syncing,
}) => {
  if (skill.sync_targets.length === 0) {
    return (
      <div className="text-sm text-[#64748b] text-center py-4">
        No sync targets configured
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
        Sync Targets
      </p>
      {skill.sync_targets.map((target) => (
        <SyncTargetRow
          key={target.target_dir}
          target={target}
          skillId={skill.id}
          onLink={onLink}
          onUnlink={onUnlink}
          syncing={syncing}
        />
      ))}
    </div>
  );
};
