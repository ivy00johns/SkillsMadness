import React from 'react';

interface RelationshipListProps {
  title: string;
  skills: string[];
  onSkillClick: (name: string) => void;
  edgeType: 'composes_with' | 'spawned_by';
}

export const RelationshipList: React.FC<RelationshipListProps> = ({
  title,
  skills,
  onSkillClick,
  edgeType,
}) => {
  if (skills.length === 0) return null;

  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xs font-semibold text-[#64748b] uppercase tracking-wider">
          {title}
        </span>
        <svg width="20" height="8" viewBox="0 0 20 8" className="flex-shrink-0">
          <line
            x1="0"
            y1="4"
            x2="20"
            y2="4"
            stroke="#64748b"
            strokeWidth="1.5"
            strokeDasharray={edgeType === 'composes_with' ? '4,2' : undefined}
          />
        </svg>
      </div>
      <div className="flex flex-col gap-1">
        {skills.map((name) => (
          <button
            key={name}
            onClick={() => onSkillClick(name)}
            className="text-left text-sm text-[#4a9eff] hover:text-[#7bb8ff] hover:underline truncate px-0 focus:outline-none focus:ring-1 focus:ring-[#4a9eff] rounded"
            title={name}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
};
