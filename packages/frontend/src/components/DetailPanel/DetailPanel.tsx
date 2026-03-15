import React, { useEffect, useRef } from 'react';
import type { Skill } from '@skillsmadness/shared';
import { SkillInfo } from './SkillInfo';
import { SyncStatus } from './SyncStatus';
import { RelationshipList } from './RelationshipList';

interface DetailPanelProps {
  skill: Skill | null;
  visible: boolean;
  onClose: () => void;
  onSkillNavigate: (skillName: string) => void;
  onLink: (skillId: string, targetDir: string) => void;
  onUnlink: (skillId: string, targetDir: string) => void;
  syncing: boolean;
}

export const DetailPanel: React.FC<DetailPanelProps> = ({
  skill,
  visible,
  onClose,
  onSkillNavigate,
  onLink,
  onUnlink,
  syncing,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on Escape
  useEffect(() => {
    if (!visible) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [visible, onClose]);

  // Scroll to top when skill changes
  useEffect(() => {
    if (panelRef.current) {
      panelRef.current.scrollTop = 0;
    }
  }, [skill?.id]);

  return (
    <>
      {/* Backdrop */}
      {visible && (
        <div
          className="absolute inset-0 z-20"
          style={{ backdropFilter: 'blur(0px)' }}
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Panel */}
      <div
        className="absolute right-0 top-0 h-full z-30 flex flex-col"
        style={{
          width: '360px',
          background: '#111127',
          borderLeft: '1px solid #2a2a4a',
          transform: visible ? 'translateX(0)' : 'translateX(100%)',
          transition: 'transform 250ms cubic-bezier(0.4, 0, 0.2, 1)',
          boxShadow: visible ? '-8px 0 32px rgba(0,0,0,0.5)' : 'none',
        }}
        role="dialog"
        aria-modal="true"
        aria-label={skill ? `Skill details: ${skill.name}` : 'Skill details'}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#2a2a4a] flex-shrink-0">
          <span className="text-xs font-semibold text-[#64748b] uppercase tracking-wider">
            Skill Details
          </span>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded text-[#64748b] hover:text-[#e2e8f0] hover:bg-[#1a1a35] transition-colors"
            aria-label="Close detail panel"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
              <path d="M13 1L1 13M1 1l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div
          ref={panelRef}
          className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-5"
        >
          {skill ? (
            <>
              <SkillInfo skill={skill} />

              <div className="border-t border-[#2a2a4a]" />

              <SyncStatus
                skill={skill}
                onLink={onLink}
                onUnlink={onUnlink}
                syncing={syncing}
              />

              {(skill.composes_with.length > 0 || skill.spawned_by.length > 0) && (
                <>
                  <div className="border-t border-[#2a2a4a]" />
                  <div className="flex flex-col gap-4">
                    <RelationshipList
                      title="Composes With"
                      skills={skill.composes_with}
                      onSkillClick={onSkillNavigate}
                      edgeType="composes_with"
                    />
                    <RelationshipList
                      title="Spawned By"
                      skills={skill.spawned_by}
                      onSkillClick={onSkillNavigate}
                      edgeType="spawned_by"
                    />
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="flex items-center justify-center h-full">
              <p className="text-[#64748b] text-sm">Select a skill to view details</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
