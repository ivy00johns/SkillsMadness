import React from 'react';
import type { Skill } from '@skillsmadness/shared';
import { CATEGORY_COLORS } from '@skillsmadness/shared';

interface SkillInfoProps {
  skill: Skill;
}

const TYPE_COLORS: Record<string, string> = {
  role: '#10b981',
  meta: '#f59e0b',
  workflow: '#c084fc',
  contract: '#4a9eff',
  orchestrator: '#4a9eff',
  standalone: '#ef4444',
};

export const SkillInfo: React.FC<SkillInfoProps> = ({ skill }) => {
  const categoryColor = CATEGORY_COLORS[skill.category] ?? '#94a3b8';
  const typeColor = TYPE_COLORS[skill.type] ?? '#94a3b8';

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div>
        <div className="flex items-start justify-between gap-2 mb-2">
          <h2 className="text-lg font-bold text-[#e2e8f0] leading-tight break-all">
            {skill.name}
          </h2>
          <div className="flex flex-col items-end gap-1 flex-shrink-0">
            {skill.version && (
              <span
                className="badge text-[10px] font-mono"
                style={{
                  backgroundColor: '#1a1a35',
                  color: '#94a3b8',
                  border: '1px solid #2a2a4a',
                }}
              >
                v{skill.version}
              </span>
            )}
            <span
              className="badge text-[10px]"
              style={{
                backgroundColor: typeColor + '22',
                color: typeColor,
                border: `1px solid ${typeColor}44`,
              }}
            >
              {skill.type}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 mb-3">
          <span
            className="w-2 h-2 rounded-full flex-shrink-0"
            style={{ backgroundColor: categoryColor }}
          />
          <span className="text-sm text-[#94a3b8]">{skill.category}</span>
        </div>

        {skill.description && (
          <p className="text-sm text-[#94a3b8] leading-relaxed">{skill.description}</p>
        )}
      </div>

      {/* Source format badge */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-[#64748b]">Format:</span>
        <span
          className="badge text-[10px]"
          style={{
            backgroundColor: '#1a1a35',
            color: '#94a3b8',
            border: '1px solid #2a2a4a',
          }}
        >
          {skill.source_format}
        </span>
      </div>

      {/* Source path */}
      <div>
        <p className="text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
          Source Path
        </p>
        <p
          className="text-xs font-mono text-[#94a3b8] break-all leading-relaxed bg-[#0a0a1a] rounded px-2 py-1.5"
          title={skill.source_path}
        >
          {skill.source_path}
        </p>
      </div>

      {/* Ownership */}
      {skill.owns_directories.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
            Owns Directories
          </p>
          <div className="flex flex-col gap-0.5">
            {skill.owns_directories.map((dir) => (
              <span key={dir} className="text-xs font-mono text-[#94a3b8]">
                {dir}
              </span>
            ))}
          </div>
        </div>
      )}

      {skill.owns_patterns.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
            Owns Patterns
          </p>
          <div className="flex flex-wrap gap-1">
            {skill.owns_patterns.map((pat) => (
              <span
                key={pat}
                className="text-xs font-mono bg-[#0a0a1a] text-[#94a3b8] px-1.5 py-0.5 rounded"
              >
                {pat}
              </span>
            ))}
          </div>
        </div>
      )}

      {skill.allowed_tools.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-[#64748b] uppercase tracking-wider mb-1">
            Allowed Tools
          </p>
          <div className="flex flex-wrap gap-1">
            {skill.allowed_tools.map((tool) => (
              <span
                key={tool}
                className="text-xs bg-[#1a1a35] text-[#94a3b8] px-1.5 py-0.5 rounded border border-[#2a2a4a]"
              >
                {tool}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Meta */}
      <div className="text-xs text-[#64748b] border-t border-[#2a2a4a] pt-3">
        <div className="flex justify-between mb-1">
          <span>Size</span>
          <span className="text-[#94a3b8]">{(skill.file_size / 1024).toFixed(1)} KB</span>
        </div>
        <div className="flex justify-between">
          <span>Modified</span>
          <span className="text-[#94a3b8]">
            {new Date(skill.last_modified).toLocaleDateString()}
          </span>
        </div>
      </div>
    </div>
  );
};
