import React, { useState } from 'react';
import type { Source } from '@skillsmadness/shared';

interface SourceCardProps {
  source: Source;
  onToggleEnabled: (id: string, enabled: boolean) => void;
  onScan: (id: string) => void;
  scanning: boolean;
}

export const SourceCard: React.FC<SourceCardProps> = ({
  source,
  onToggleEnabled,
  onScan,
  scanning,
}) => {
  const [toggling, setToggling] = useState(false);

  const handleToggle = async () => {
    setToggling(true);
    try {
      await fetch(`/api/sources/${source.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !source.enabled }),
      });
      onToggleEnabled(source.id, !source.enabled);
    } finally {
      setToggling(false);
    }
  };

  const TOOL_COLORS: Record<string, string> = {
    claude: '#4a9eff',
    cursor: '#10b981',
    generic: '#94a3b8',
  };
  const toolColor = TOOL_COLORS[source.tool] ?? '#94a3b8';

  return (
    <div
      className={`bg-[#1a1a35] border rounded-lg p-4 flex flex-col gap-3 transition-opacity ${
        source.enabled ? 'border-[#2a2a4a] opacity-100' : 'border-[#2a2a4a] opacity-60'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-[#e2e8f0] truncate">
              {source.name}
            </span>
            <span
              className="text-[10px] px-1.5 py-0.5 rounded font-medium flex-shrink-0"
              style={{
                backgroundColor: toolColor + '22',
                color: toolColor,
                border: `1px solid ${toolColor}44`,
              }}
            >
              {source.tool}
            </span>
          </div>
          <span className="text-[10px] text-[#64748b] bg-[#0a0a1a] px-1.5 py-0.5 rounded font-mono truncate">
            {source.type}
          </span>
        </div>

        {/* Enable/Disable toggle */}
        <button
          onClick={handleToggle}
          disabled={toggling}
          className={`relative w-10 h-5 rounded-full transition-colors flex-shrink-0 ${
            source.enabled ? 'bg-[#10b981]' : 'bg-[#2a2a4a]'
          } disabled:opacity-50`}
          aria-label={source.enabled ? 'Disable source' : 'Enable source'}
          role="switch"
          aria-checked={source.enabled}
        >
          <span
            className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
              source.enabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* Path */}
      <p
        className="text-xs font-mono text-[#64748b] truncate"
        title={source.path}
      >
        {source.path}
      </p>

      {/* Stats */}
      <div className="flex items-center justify-between text-xs text-[#64748b]">
        <span>
          <span className="text-[#e2e8f0] font-semibold">{source.skill_count}</span> skills
        </span>
        <span>
          {source.last_scanned
            ? `Scanned ${new Date(source.last_scanned).toLocaleDateString()}`
            : 'Never scanned'}
        </span>
      </div>

      {/* Scan button */}
      <button
        onClick={() => onScan(source.id)}
        disabled={scanning || !source.enabled}
        className="flex items-center justify-center gap-1.5 w-full py-1.5 text-xs font-medium rounded bg-[#0a0a1a] border border-[#2a2a4a] text-[#94a3b8] hover:text-[#e2e8f0] hover:border-[#4a9eff]/40 transition-colors disabled:opacity-50"
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 16 16"
          fill="currentColor"
          className={scanning ? 'animate-spin' : ''}
        >
          <path d="M13.65 2.35A8 8 0 1 0 15 8h-2a6 6 0 1 1-1.1-3.5L10 6h5V1l-1.35 1.35z" />
        </svg>
        Scan Now
      </button>
    </div>
  );
};
