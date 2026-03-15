import React from 'react';
import type { ViewMode, FilterState, SortColumn } from '../../types';
import type { Skill, GraphData, SyncBulkAction } from '@skillsmadness/shared';
import { TopBar } from '../TopBar/TopBar';
import { ClusterGraph } from '../Graph/ClusterGraph';
import { SkillList } from '../SkillList/SkillList';
import { SyncDashboard } from '../SyncDashboard/SyncDashboard';
import { DetailPanel } from '../DetailPanel/DetailPanel';

interface AppShellProps {
  // Data
  skills: Skill[];
  graphData: GraphData | null;
  loading: boolean;
  onRefetch: () => void;

  // View state
  view: ViewMode;
  onViewChange: (v: ViewMode) => void;

  // Search & filter
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filters: FilterState;
  onFiltersChange: (f: FilterState) => void;
  filteredSkills: Skill[];
  matchedIds: Set<string>;
  sortColumn: SortColumn;
  sortDirection: 'asc' | 'desc';
  onSortChange: (col: SortColumn) => void;

  // Selection
  selectedSkillId: string | null;
  onSkillSelect: (skillId: string | null) => void;

  // Sync
  onLink: (skillId: string, targetDir: string) => void;
  onUnlink: (skillId: string, targetDir: string) => void;
  onBulkSync: (actions: SyncBulkAction[]) => Promise<void>;
  syncing: boolean;
}

export const AppShell: React.FC<AppShellProps> = ({
  skills,
  graphData,
  loading,
  onRefetch,
  view,
  onViewChange,
  searchQuery,
  onSearchChange,
  filters,
  onFiltersChange,
  filteredSkills,
  matchedIds,
  sortColumn,
  sortDirection,
  onSortChange,
  selectedSkillId,
  onSkillSelect,
  onLink,
  onUnlink,
  onBulkSync,
  syncing,
}) => {
  const selectedSkill = selectedSkillId
    ? skills.find((s) => s.id === selectedSkillId) ?? null
    : null;

  const isPanelOpen = selectedSkill !== null;

  const handleNodeClick = (skillId: string, _skillName: string) => {
    onSkillSelect(skillId);
  };

  const handleSkillRowClick = (skill: Skill) => {
    onSkillSelect(skill.id);
  };

  const handleRelationshipNavigate = (skillName: string) => {
    // Find the skill by name and select it
    const skill = skills.find((s) => s.name === skillName);
    if (skill) {
      onSkillSelect(skill.id);
      // Switch to graph view to highlight it there
      if (view !== 'graph') onViewChange('graph');
    }
  };

  const handleSyncMatrixSkillClick = (skillId: string) => {
    onSkillSelect(skillId);
  };

  return (
    <div className="flex flex-col h-full w-full overflow-hidden bg-[#0a0a1a]">
      {/* Top Bar */}
      <TopBar
        view={view}
        onViewChange={onViewChange}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        filters={filters}
        onFiltersChange={onFiltersChange}
        skillCount={filteredSkills.length}
        loading={loading}
        onRefetch={onRefetch}
      />

      {/* Main content area */}
      <div className="flex-1 relative overflow-hidden">
        {/* Graph View */}
        <div
          className={`absolute inset-0 transition-opacity duration-200 ${
            view === 'graph' ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
          aria-hidden={view !== 'graph'}
        >
          <ClusterGraph
            graphData={graphData}
            selectedSkillId={selectedSkillId}
            matchedIds={matchedIds}
            hasSearch={searchQuery.trim().length > 0 || filters.categories.length > 0}
            filters={filters}
            onNodeClick={handleNodeClick}
            onFiltersChange={onFiltersChange}
          />
        </div>

        {/* List View */}
        <div
          className={`absolute inset-0 bg-[#0a0a1a] transition-opacity duration-200 ${
            view === 'list' ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
          aria-hidden={view !== 'list'}
        >
          <SkillList
            skills={filteredSkills}
            selectedSkillId={selectedSkillId}
            sortColumn={sortColumn}
            sortDirection={sortDirection}
            onSortChange={onSortChange}
            onSkillClick={handleSkillRowClick}
          />
        </div>

        {/* Sync Dashboard View */}
        <div
          className={`absolute inset-0 bg-[#0a0a1a] transition-opacity duration-200 ${
            view === 'sync' ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
          aria-hidden={view !== 'sync'}
        >
          <SyncDashboard
            onBulkSync={onBulkSync}
            syncing={syncing}
            onSkillClick={handleSyncMatrixSkillClick}
          />
        </div>

        {/* Detail Panel */}
        <DetailPanel
          skill={selectedSkill}
          visible={isPanelOpen}
          onClose={() => onSkillSelect(null)}
          onSkillNavigate={handleRelationshipNavigate}
          onLink={onLink}
          onUnlink={onUnlink}
          syncing={syncing}
        />
      </div>
    </div>
  );
};
