import React from 'react';
import type { FilterState } from '../../types';
import { CATEGORY_COLORS } from '@skillsmadness/shared';

interface GraphControlsProps {
  filters: FilterState;
  onFiltersChange: (f: FilterState) => void;
  onZoomFit: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
}

const CATEGORIES = Object.keys(CATEGORY_COLORS);
const TYPES = ['role', 'meta', 'workflow', 'contract', 'orchestrator', 'standalone'];
const SYNC_STATUSES = ['synced', 'stale', 'missing', 'orphaned'];

const SYNC_COLORS: Record<string, string> = {
  synced: '#10b981',
  stale: '#f59e0b',
  missing: '#ef4444',
  orphaned: '#8b5cf6',
};

export const GraphControls: React.FC<GraphControlsProps> = ({
  filters,
  onFiltersChange,
  onZoomFit,
  onZoomIn,
  onZoomOut,
}) => {
  const toggleCategory = (cat: string) => {
    const cats = filters.categories.includes(cat)
      ? filters.categories.filter((c) => c !== cat)
      : [...filters.categories, cat];
    onFiltersChange({ ...filters, categories: cats });
  };

  const toggleSyncStatus = (status: string) => {
    const statuses = filters.syncStatuses.includes(status)
      ? filters.syncStatuses.filter((s) => s !== status)
      : [...filters.syncStatuses, status];
    onFiltersChange({ ...filters, syncStatuses: statuses });
  };

  return (
    <div className="absolute bottom-4 left-4 flex flex-col gap-2 z-10">
      {/* Zoom controls */}
      <div className="flex flex-col gap-1 bg-[#111127] border border-[#2a2a4a] rounded-lg p-1">
        <button
          onClick={onZoomIn}
          className="w-8 h-8 flex items-center justify-center text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-[#1a1a35] rounded"
          title="Zoom in"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
            <path d="M7 1v6H1v2h6v6h2V9h6V7H9V1z" />
          </svg>
        </button>
        <button
          onClick={onZoomOut}
          className="w-8 h-8 flex items-center justify-center text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-[#1a1a35] rounded"
          title="Zoom out"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
            <path d="M1 7h14v2H1z" />
          </svg>
        </button>
        <button
          onClick={onZoomFit}
          className="w-8 h-8 flex items-center justify-center text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-[#1a1a35] rounded"
          title="Zoom to fit"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
            <path d="M1 1h5v2H3v3H1V1zm9 0h5v5h-2V3h-3V1zM1 10h2v3h3v2H1v-5zm12 3h-3v2h5v-5h-2v3z" />
          </svg>
        </button>
      </div>

      {/* Filter panel */}
      <div className="bg-[#111127] border border-[#2a2a4a] rounded-lg p-3 flex flex-col gap-3 min-w-[160px]">
        <div>
          <p className="text-[10px] font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
            Category
          </p>
          <div className="flex flex-col gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => toggleCategory(cat)}
                className={`flex items-center gap-2 text-xs px-2 py-1 rounded text-left transition-colors ${
                  filters.categories.includes(cat)
                    ? 'bg-[#1a1a35] text-[#e2e8f0]'
                    : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full flex-shrink-0"
                  style={{ backgroundColor: CATEGORY_COLORS[cat] ?? '#94a3b8' }}
                />
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-[10px] font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
            Sync Status
          </p>
          <div className="flex flex-col gap-1">
            {SYNC_STATUSES.map((status) => (
              <button
                key={status}
                onClick={() => toggleSyncStatus(status)}
                className={`flex items-center gap-2 text-xs px-2 py-1 rounded text-left transition-colors ${
                  filters.syncStatuses.includes(status)
                    ? 'bg-[#1a1a35] text-[#e2e8f0]'
                    : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full flex-shrink-0"
                  style={{ backgroundColor: SYNC_COLORS[status] ?? '#94a3b8' }}
                />
                {status}
              </button>
            ))}
          </div>
        </div>

        {(filters.categories.length > 0 || filters.syncStatuses.length > 0 || filters.types.length > 0) && (
          <button
            onClick={() => onFiltersChange({ categories: [], types: [], syncStatuses: [] })}
            className="text-xs text-[#64748b] hover:text-[#94a3b8] text-left"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Legend */}
      <div className="bg-[#111127] border border-[#2a2a4a] rounded-lg p-3">
        <p className="text-[10px] font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
          Edges
        </p>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-xs text-[#94a3b8]">
            <svg width="24" height="8" viewBox="0 0 24 8">
              <line x1="0" y1="4" x2="24" y2="4" stroke="#94a3b8" strokeWidth="1.5" />
            </svg>
            spawned_by
          </div>
          <div className="flex items-center gap-2 text-xs text-[#94a3b8]">
            <svg width="24" height="8" viewBox="0 0 24 8">
              <line
                x1="0"
                y1="4"
                x2="24"
                y2="4"
                stroke="#94a3b8"
                strokeWidth="1.5"
                strokeDasharray="6,3"
              />
            </svg>
            composes_with
          </div>
        </div>
      </div>
    </div>
  );
};
