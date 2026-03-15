import React from 'react';
import type { ViewMode } from '../../types';

interface ViewToggleProps {
  current: ViewMode;
  onChange: (view: ViewMode) => void;
}

const VIEWS: { id: ViewMode; label: string }[] = [
  { id: 'graph', label: 'Graph' },
  { id: 'list', label: 'List' },
  { id: 'sync', label: 'Sync' },
];

export const ViewToggle: React.FC<ViewToggleProps> = ({ current, onChange }) => {
  return (
    <div
      className="view-toggle flex items-center bg-[#1a1a35] border border-[#2a2a4a] rounded-lg p-0.5"
      role="tablist"
      aria-label="View mode"
    >
      {VIEWS.map((view) => (
        <button
          key={view.id}
          role="tab"
          aria-selected={current === view.id}
          onClick={() => onChange(view.id)}
          className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
            current === view.id
              ? 'active bg-[#2a2a4a] text-[#e2e8f0]'
              : 'text-[#64748b] hover:text-[#94a3b8]'
          }`}
        >
          {view.label}
        </button>
      ))}
    </div>
  );
};
