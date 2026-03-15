import React, { useState, useRef, useEffect } from 'react';
import type { ViewMode, FilterState } from '../../types';
import { SearchInput } from './SearchInput';
import { ViewToggle } from './ViewToggle';
import { CATEGORY_COLORS } from '@skillsmadness/shared';

interface TopBarProps {
  view: ViewMode;
  onViewChange: (view: ViewMode) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filters: FilterState;
  onFiltersChange: (f: FilterState) => void;
  skillCount: number;
  loading: boolean;
  onRefetch: () => void;
}

const CATEGORIES = Object.keys(CATEGORY_COLORS);
const TYPES = ['role', 'meta', 'workflow', 'contract', 'orchestrator', 'standalone'];
const SYNC_STATUSES = ['synced', 'stale', 'missing', 'orphaned', 'conflict'];

const SYNC_COLORS: Record<string, string> = {
  synced: '#10b981',
  stale: '#f59e0b',
  missing: '#ef4444',
  orphaned: '#8b5cf6',
  conflict: '#f97316',
};

export const TopBar: React.FC<TopBarProps> = ({
  view,
  onViewChange,
  searchQuery,
  onSearchChange,
  filters,
  onFiltersChange,
  skillCount,
  loading,
  onRefetch,
}) => {
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  const activeFilterCount =
    filters.categories.length + filters.types.length + filters.syncStatuses.length;

  // Close filter dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    };
    if (filterOpen) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [filterOpen]);

  const toggleCategory = (cat: string) => {
    const cats = filters.categories.includes(cat)
      ? filters.categories.filter((c) => c !== cat)
      : [...filters.categories, cat];
    onFiltersChange({ ...filters, categories: cats });
  };

  const toggleType = (type: string) => {
    const types = filters.types.includes(type)
      ? filters.types.filter((t) => t !== type)
      : [...filters.types, type];
    onFiltersChange({ ...filters, types });
  };

  const toggleSyncStatus = (status: string) => {
    const statuses = filters.syncStatuses.includes(status)
      ? filters.syncStatuses.filter((s) => s !== status)
      : [...filters.syncStatuses, status];
    onFiltersChange({ ...filters, syncStatuses: statuses });
  };

  const clearFilters = () => {
    onFiltersChange({ categories: [], types: [], syncStatuses: [] });
  };

  return (
    <header
      className="h-14 flex items-center gap-4 px-4 border-b border-[#2a2a4a] bg-[#111127] flex-shrink-0 z-10"
      role="banner"
    >
      {/* Logo / Title */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <div className="w-6 h-6 rounded bg-gradient-to-br from-[#4a9eff] to-[#c084fc] flex items-center justify-center">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="white">
            <circle cx="2" cy="6" r="1.5" />
            <circle cx="6" cy="2" r="1.5" />
            <circle cx="10" cy="6" r="1.5" />
            <circle cx="6" cy="10" r="1.5" />
            <line x1="2" y1="6" x2="6" y2="2" stroke="white" strokeWidth="0.75" />
            <line x1="6" y1="2" x2="10" y2="6" stroke="white" strokeWidth="0.75" />
            <line x1="6" y1="10" x2="10" y2="6" stroke="white" strokeWidth="0.75" />
            <line x1="2" y1="6" x2="6" y2="10" stroke="white" strokeWidth="0.75" />
          </svg>
        </div>
        <span className="text-sm font-bold text-[#e2e8f0] tracking-tight">SkillsMadness</span>
      </div>

      <div className="w-px h-5 bg-[#2a2a4a]" />

      {/* Center: Search + Filter */}
      <div className="flex-1 flex items-center gap-2">
        <SearchInput value={searchQuery} onChange={onSearchChange} />

        {/* Filter dropdown */}
        <div ref={filterRef} className="relative">
          <button
            onClick={() => setFilterOpen((o) => !o)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border transition-colors ${
              activeFilterCount > 0
                ? 'bg-[#4a9eff]/10 border-[#4a9eff]/40 text-[#4a9eff]'
                : 'bg-[#1a1a35] border-[#2a2a4a] text-[#64748b] hover:text-[#94a3b8]'
            }`}
            aria-expanded={filterOpen}
            aria-haspopup="true"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
              <path d="M1 3h14v1.5l-5 5V15l-4-2V9.5L1 4.5V3z" />
            </svg>
            Filter
            {activeFilterCount > 0 && (
              <span className="bg-[#4a9eff] text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          {filterOpen && (
            <div className="absolute top-full left-0 mt-2 bg-[#111127] border border-[#2a2a4a] rounded-lg shadow-xl z-50 min-w-[240px] p-3 flex flex-col gap-3">
              {/* Categories */}
              <div>
                <p className="text-[10px] font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
                  Category
                </p>
                <div className="flex flex-wrap gap-1">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => toggleCategory(cat)}
                      className={`px-2 py-1 text-xs rounded-md transition-colors flex items-center gap-1 ${
                        filters.categories.includes(cat)
                          ? 'text-white'
                          : 'text-[#94a3b8] bg-[#1a1a35] hover:bg-[#2a2a4a]'
                      }`}
                      style={
                        filters.categories.includes(cat)
                          ? {
                              backgroundColor: (CATEGORY_COLORS[cat] ?? '#94a3b8') + '33',
                              color: CATEGORY_COLORS[cat] ?? '#94a3b8',
                              border: `1px solid ${CATEGORY_COLORS[cat] ?? '#94a3b8'}55`,
                            }
                          : {}
                      }
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: CATEGORY_COLORS[cat] ?? '#94a3b8' }}
                      />
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Types */}
              <div>
                <p className="text-[10px] font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
                  Type
                </p>
                <div className="flex flex-wrap gap-1">
                  {TYPES.map((type) => (
                    <button
                      key={type}
                      onClick={() => toggleType(type)}
                      className={`px-2 py-1 text-xs rounded-md border transition-colors ${
                        filters.types.includes(type)
                          ? 'bg-[#2a2a4a] border-[#4a9eff]/40 text-[#e2e8f0]'
                          : 'bg-[#1a1a35] border-[#2a2a4a] text-[#94a3b8] hover:bg-[#2a2a4a]'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sync Status */}
              <div>
                <p className="text-[10px] font-semibold text-[#64748b] uppercase tracking-wider mb-1.5">
                  Sync Status
                </p>
                <div className="flex flex-wrap gap-1">
                  {SYNC_STATUSES.map((status) => (
                    <button
                      key={status}
                      onClick={() => toggleSyncStatus(status)}
                      className={`px-2 py-1 text-xs rounded-md flex items-center gap-1 transition-colors ${
                        filters.syncStatuses.includes(status)
                          ? 'text-white'
                          : 'bg-[#1a1a35] text-[#94a3b8] hover:bg-[#2a2a4a]'
                      }`}
                      style={
                        filters.syncStatuses.includes(status)
                          ? {
                              backgroundColor: (SYNC_COLORS[status] ?? '#94a3b8') + '22',
                              color: SYNC_COLORS[status] ?? '#94a3b8',
                              border: `1px solid ${SYNC_COLORS[status] ?? '#94a3b8'}44`,
                            }
                          : {}
                      }
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: SYNC_COLORS[status] ?? '#94a3b8' }}
                      />
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              {activeFilterCount > 0 && (
                <button
                  onClick={clearFilters}
                  className="text-xs text-[#64748b] hover:text-[#94a3b8] text-left border-t border-[#2a2a4a] pt-2"
                >
                  Clear all filters
                </button>
              )}
            </div>
          )}
        </div>

        {/* Skill count */}
        <span className="text-xs text-[#64748b]">
          {skillCount} skill{skillCount !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Right: Refresh + View toggle */}
      <div className="flex items-center gap-3 flex-shrink-0">
        <button
          onClick={onRefetch}
          disabled={loading}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-[#64748b] hover:text-[#94a3b8] hover:bg-[#1a1a35] border border-[#2a2a4a] transition-colors disabled:opacity-50"
          title="Refresh skills"
          aria-label="Refresh skills"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="currentColor"
            className={loading ? 'animate-spin' : ''}
          >
            <path d="M13.65 2.35A8 8 0 1 0 15 8h-2a6 6 0 1 1-1.1-3.5L10 6h5V1l-1.35 1.35z" />
          </svg>
        </button>

        <ViewToggle current={view} onChange={onViewChange} />
      </div>
    </header>
  );
};
