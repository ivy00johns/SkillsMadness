import { useState, useMemo, useCallback } from 'react';
import type { Skill } from '@skillsmadness/shared';
import type { FilterState, SortColumn, SortDirection } from '../types';

interface UseSearchResult {
  searchQuery: string;
  filters: FilterState;
  sortColumn: SortColumn;
  sortDirection: SortDirection;
  setSearchQuery: (q: string) => void;
  setFilters: (f: FilterState) => void;
  setSortColumn: (col: SortColumn) => void;
  setSortDirection: (dir: SortDirection) => void;
  toggleSort: (col: SortColumn) => void;
  filteredSkills: Skill[];
  matchedIds: Set<string>;
}

export function useSearch(skills: Skill[]): UseSearchResult {
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<FilterState>({
    categories: [],
    types: [],
    syncStatuses: [],
  });
  const [sortColumn, setSortColumn] = useState<SortColumn>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const toggleSort = useCallback(
    (col: SortColumn) => {
      if (col === sortColumn) {
        setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortColumn(col);
        setSortDirection('asc');
      }
    },
    [sortColumn]
  );

  const matchedIds = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const ids = new Set<string>();

    for (const skill of skills) {
      const nameMatch = !q || skill.name.toLowerCase().includes(q);
      const descMatch = !q || skill.description.toLowerCase().includes(q);
      if (nameMatch || descMatch) {
        ids.add(skill.id);
      }
    }
    return ids;
  }, [skills, searchQuery]);

  const filteredSkills = useMemo(() => {
    let result = skills.filter((skill) => {
      // Search filter
      if (!matchedIds.has(skill.id)) return false;

      // Category filter
      if (filters.categories.length > 0 && !filters.categories.includes(skill.category)) {
        return false;
      }

      // Type filter
      if (filters.types.length > 0 && !filters.types.includes(skill.type)) {
        return false;
      }

      // Sync status filter
      if (filters.syncStatuses.length > 0) {
        const hasMatchingStatus = skill.sync_targets.some((t) =>
          filters.syncStatuses.includes(t.status)
        );
        if (!hasMatchingStatus) return false;
      }

      return true;
    });

    // Sort
    result = [...result].sort((a, b) => {
      let aVal = '';
      let bVal = '';

      switch (sortColumn) {
        case 'name':
          aVal = a.name;
          bVal = b.name;
          break;
        case 'type':
          aVal = a.type;
          bVal = b.type;
          break;
        case 'category':
          aVal = a.category;
          bVal = b.category;
          break;
        case 'version':
          aVal = a.version ?? '';
          bVal = b.version ?? '';
          break;
        case 'source':
          aVal = a.source_path;
          bVal = b.source_path;
          break;
        case 'sync': {
          const statusOrder = { synced: 0, stale: 1, conflict: 2, missing: 3, orphaned: 4 };
          const aStatus = a.sync_targets[0]?.status ?? 'missing';
          const bStatus = b.sync_targets[0]?.status ?? 'missing';
          const aOrd = statusOrder[aStatus as keyof typeof statusOrder] ?? 99;
          const bOrd = statusOrder[bStatus as keyof typeof statusOrder] ?? 99;
          return sortDirection === 'asc' ? aOrd - bOrd : bOrd - aOrd;
        }
      }

      const cmp = aVal.localeCompare(bVal);
      return sortDirection === 'asc' ? cmp : -cmp;
    });

    return result;
  }, [skills, matchedIds, filters, sortColumn, sortDirection]);

  return {
    searchQuery,
    filters,
    sortColumn,
    sortDirection,
    setSearchQuery,
    setFilters,
    setSortColumn,
    setSortDirection,
    toggleSort,
    filteredSkills,
    matchedIds,
  };
}
