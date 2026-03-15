import React, { useState, useCallback } from 'react';
import type { ViewMode } from './types';
import type { SyncBulkAction } from '@skillsmadness/shared';
import { AppShell } from './components/Layout/AppShell';
import { useSkills } from './hooks/useSkills';
import { useSync } from './hooks/useSync';
import { useSearch } from './hooks/useSearch';

function App() {
  const [view, setView] = useState<ViewMode>('graph');
  const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null);

  const { skills, graphData, loading, refetch } = useSkills();
  const { syncing, linkSkill, unlinkSkill, bulkSync } = useSync();
  const {
    searchQuery,
    filters,
    sortColumn,
    sortDirection,
    setSearchQuery,
    setFilters,
    toggleSort,
    filteredSkills,
    matchedIds,
  } = useSearch(skills);

  const handleLink = useCallback(
    async (skillId: string, targetDir: string) => {
      await linkSkill(skillId, targetDir);
      refetch();
    },
    [linkSkill, refetch]
  );

  const handleUnlink = useCallback(
    async (skillId: string, targetDir: string) => {
      await unlinkSkill(skillId, targetDir);
      refetch();
    },
    [unlinkSkill, refetch]
  );

  const handleBulkSync = useCallback(
    async (actions: SyncBulkAction[]) => {
      await bulkSync(actions);
      refetch();
    },
    [bulkSync, refetch]
  );

  return (
    <AppShell
      skills={skills}
      graphData={graphData}
      loading={loading}
      onRefetch={refetch}
      view={view}
      onViewChange={setView}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      filters={filters}
      onFiltersChange={setFilters}
      filteredSkills={filteredSkills}
      matchedIds={matchedIds}
      sortColumn={sortColumn}
      sortDirection={sortDirection}
      onSortChange={toggleSort}
      selectedSkillId={selectedSkillId}
      onSkillSelect={setSelectedSkillId}
      onLink={handleLink}
      onUnlink={handleUnlink}
      onBulkSync={handleBulkSync}
      syncing={syncing}
    />
  );
}

export default App;
