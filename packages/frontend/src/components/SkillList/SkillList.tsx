import React from 'react';
import type { Skill } from '@skillsmadness/shared';
import type { SortColumn, SortDirection } from '../../types';
import { SkillRow } from './SkillRow';

interface SkillListProps {
  skills: Skill[];
  selectedSkillId: string | null;
  sortColumn: SortColumn;
  sortDirection: SortDirection;
  onSortChange: (col: SortColumn) => void;
  onSkillClick: (skill: Skill) => void;
}

interface ColumnDef {
  id: SortColumn;
  label: string;
  width?: string;
}

const COLUMNS: ColumnDef[] = [
  { id: 'name', label: 'Name' },
  { id: 'type', label: 'Type', width: '80px' },
  { id: 'category', label: 'Category', width: '120px' },
  { id: 'version', label: 'Version', width: '80px' },
  { id: 'source', label: 'Source' },
  { id: 'sync', label: 'Sync Status', width: '160px' },
];

const SortIcon: React.FC<{ active: boolean; direction: SortDirection }> = ({
  active,
  direction,
}) => (
  <svg
    width="10"
    height="10"
    viewBox="0 0 10 10"
    fill="currentColor"
    className={`inline-block ml-1 transition-colors ${active ? 'text-[#4a9eff]' : 'text-[#64748b]'}`}
  >
    {direction === 'asc' && active ? (
      <path d="M5 2L9 8H1z" />
    ) : direction === 'desc' && active ? (
      <path d="M5 8L1 2h8z" />
    ) : (
      <path d="M5 2L9 6H1zM5 8L1 6h8z" opacity="0.5" />
    )}
  </svg>
);

export const SkillList: React.FC<SkillListProps> = ({
  skills,
  selectedSkillId,
  sortColumn,
  sortDirection,
  onSortChange,
  onSkillClick,
}) => {
  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="overflow-auto flex-1">
        <table
          className="skill-table w-full border-collapse text-left"
          role="grid"
          aria-label="Skills list"
        >
          <thead>
            <tr className="border-b border-[#2a2a4a]">
              {COLUMNS.map((col) => (
                <th
                  key={col.id}
                  className="px-4 py-2.5 text-xs font-semibold text-[#64748b] uppercase tracking-wider cursor-pointer select-none hover:text-[#94a3b8] transition-colors"
                  style={{ width: col.width }}
                  onClick={() => onSortChange(col.id)}
                  role="columnheader"
                  aria-sort={
                    sortColumn === col.id
                      ? sortDirection === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                >
                  {col.label}
                  <SortIcon active={sortColumn === col.id} direction={sortDirection} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {skills.length === 0 ? (
              <tr>
                <td
                  colSpan={COLUMNS.length}
                  className="px-4 py-12 text-center text-[#64748b] text-sm"
                >
                  No skills match your search
                </td>
              </tr>
            ) : (
              skills.map((skill) => (
                <SkillRow
                  key={skill.id}
                  skill={skill}
                  selected={skill.id === selectedSkillId}
                  onClick={onSkillClick}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Footer count */}
      <div className="px-4 py-2 border-t border-[#2a2a4a] text-xs text-[#64748b] flex-shrink-0">
        {skills.length} skill{skills.length !== 1 ? 's' : ''}
      </div>
    </div>
  );
};
