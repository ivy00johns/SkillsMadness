// @skillsmadness/shared - v1 contract types
// Source of truth for all shared interfaces between frontend and backend

// ============================================================
// Core Domain Types
// ============================================================

export type SkillType = 'role' | 'meta' | 'workflow' | 'contract' | 'orchestrator' | 'standalone';

export type SourceFormat = 'claude' | 'cursor' | 'unknown';

export type SyncStatus = 'synced' | 'stale' | 'missing' | 'orphaned' | 'conflict';

export type LinkType = 'symlink' | 'copy';

export type SourceType = 'repo' | 'global' | 'project';

export type ToolType = 'claude' | 'cursor' | 'generic';

// ============================================================
// Skill
// ============================================================

export interface SyncTarget {
  target_dir: string;
  tool: 'claude' | 'cursor';
  status: SyncStatus;
  link_type: LinkType | null;
  target_path: string | null;
  target_hash: string | null;
}

export interface Skill {
  id: string;                    // hash of source_path
  name: string;                  // from frontmatter
  version: string | null;        // semver or null
  description: string;           // from frontmatter
  type: SkillType;               // inferred from category/path
  category: string;              // roles, meta, workflows, contracts, standalone

  // Relationship fields
  composes_with: string[];       // skill names
  spawned_by: string[];          // skill names

  // Ownership fields
  owns_directories: string[];
  owns_patterns: string[];
  shared_read: string[];
  allowed_tools: string[];

  // Source info
  source_path: string;           // absolute path to SKILL.md
  source_id: string;             // which configured source this belongs to
  source_format: SourceFormat;

  // Computed fields
  content_hash: string;          // MD5 of file content for drift detection
  last_modified: string;         // ISO timestamp
  file_size: number;

  // Sync state (computed by joining with sync_targets)
  sync_targets: SyncTarget[];
}

// ============================================================
// Source
// ============================================================

export interface Source {
  id: string;
  name: string;
  path: string;
  type: SourceType;
  tool: ToolType;
  enabled: boolean;
  last_scanned: string | null;
  skill_count: number;           // computed at query time
}

// ============================================================
// Graph Data
// ============================================================

export interface GraphNode {
  id: string;                    // skill.name (NOT skill.id hash) — key for edge resolution
  skill: Skill;
  cluster: string;               // category name
  x?: number;
  y?: number;
}

export interface GraphEdge {
  source: string;                // skill name (matches GraphNode.id)
  target: string;                // skill name (matches GraphNode.id)
  type: 'composes_with' | 'spawned_by';
}

export interface GraphCluster {
  id: string;                    // category name
  label: string;
  color: string;
  nodeCount: number;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  clusters: GraphCluster[];
}

// ============================================================
// API Response Types
// ============================================================

export interface ScanStats {
  scanned: number;
  added: number;
  updated: number;
  removed: number;
}

export interface SkillsResponse {
  skills: Skill[];
  total: number;
}

export interface SkillResponse {
  skill: Skill;
}

export interface SourcesResponse {
  sources: Source[];
}

export interface SourceResponse {
  source: Source;
}

export interface SyncStatusResponse {
  targets: {
    tool: string;
    dir: string;
    total: number;
    synced: number;
    stale: number;
    missing: number;
  }[];
  skills: {
    skill_id: string;
    name: string;
    targets: SyncTarget[];
  }[];
}

export interface SyncLinkResponse {
  success: boolean;
  sync_target: SyncTarget;
}

export interface SyncBulkAction {
  skill_id: string;
  target_dir: string;
  action: 'link' | 'unlink';
  method?: LinkType;             // defaults to 'symlink' for 'link' actions
}

export interface SyncBulkResponse {
  results: {
    skill_id: string;
    success: boolean;
    error?: string;
  }[];
}

export interface GraphResponse extends GraphData {}

// ============================================================
// WebSocket Event Types
// ============================================================

export type WSEvent =
  | { type: 'skill:updated'; skill: Skill }
  | { type: 'skill:added'; skill: Skill }
  | { type: 'skill:removed'; skillId: string }
  | { type: 'sync:changed'; skillId: string; target: SyncTarget }
  | { type: 'scan:complete'; source_id: string; stats: ScanStats };

// ============================================================
// API Query Parameters
// ============================================================

export interface SkillsQueryParams {
  type?: SkillType;
  category?: string;
  source_id?: string;
  search?: string;
}

export interface GraphQueryParams {
  source_id?: string;
  type?: SkillType;
}

// ============================================================
// Category Color Map (shared between graph builder and frontend)
// ============================================================

export const CATEGORY_COLORS: Record<string, string> = {
  roles: '#10b981',
  meta: '#f59e0b',
  workflows: '#c084fc',
  contracts: '#4a9eff',
  standalone: '#ef4444',
  orchestrator: '#4a9eff',
};
