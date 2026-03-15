import React from 'react';
import type { Skill } from '@skillsmadness/shared';
import { CATEGORY_COLORS } from '@skillsmadness/shared';

interface SkillRowProps {
  skill: Skill;
  selected: boolean;
  onClick: (skill: Skill) => void;
}

const SYNC_COLORS: Record<string, string> = {
  synced: '#10b981',
  stale: '#f59e0b',
  missing: '#ef4444',
  orphaned: '#8b5cf6',
  conflict: '#f97316',
};

export const SkillRow: React.FC<SkillRowProps> = ({ skill, selected, onClick }) => {
  const categoryColor = CATEGORY_COLORS[skill.category] ?? '#94a3b8';

  return (
    <tr
      onClick={() => onClick(skill)}
      className={`cursor-pointer transition-colors ${
        selected ? 'bg-[#4a9eff]/10' : 'hover:bg-[#1a1a35]'
      }`}
      role="row"
    >
      {/* Name */}
      <td className="px-4 py-2.5">
        <span className="text-sm font-medium text-[#e2e8f0]">{skill.name}</span>
      </td>

      {/* Type */}
      <td className="px-4 py-2.5">
        <span className="text-xs text-[#94a3b8]">{skill.type}</span>
      </td>

      {/* Category */}
      <td className="px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <span
            className="w-1.5 h-1.5 rounded-full flex-shrink-0"
            style={{ backgroundColor: categoryColor }}
          />
          <span className="text-xs text-[#94a3b8]">{skill.category}</span>
        </div>
      </td>

      {/* Version */}
      <td className="px-4 py-2.5">
        <span className="text-xs font-mono text-[#64748b]">{skill.version ?? '—'}</span>
      </td>

      {/* Source */}
      <td className="px-4 py-2.5 max-w-[200px]">
        <span
          className="text-xs font-mono text-[#64748b] truncate block"
          title={skill.source_path}
        >
          {skill.source_path.split('/').slice(-3).join('/')}
        </span>
      </td>

      {/* Sync Status */}
      <td className="px-4 py-2.5">
        {skill.sync_targets.length === 0 ? (
          <span className="text-xs text-[#64748b]">—</span>
        ) : (
          <div className="flex gap-1.5 flex-wrap">
            {skill.sync_targets.map((target) => (
              <div
                key={target.target_dir}
                className="flex items-center gap-1"
                title={`${target.tool}: ${target.status} (${target.target_dir})`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: SYNC_COLORS[target.status] ?? '#64748b' }}
                />
                <span className="text-[10px] text-[#64748b]">{target.tool}</span>
              </div>
            ))}
          </div>
        )}
      </td>
    </tr>
  );
};
