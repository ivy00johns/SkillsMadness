/**
 * Backend-specific types — raw database row shapes.
 * These are NOT duplicates of shared types; they represent
 * the SQLite row format before JSON fields are parsed.
 */

export interface SkillRow {
  id: string;
  name: string;
  version: string | null;
  description: string | null;
  type: string;
  category: string;
  source_id: string;
  source_path: string;
  source_format: string;
  content_hash: string;
  last_modified: string;
  file_size: number;
  composes_with: string;      // JSON string
  spawned_by: string;         // JSON string
  owns_directories: string;   // JSON string
  owns_patterns: string;      // JSON string
  shared_read: string;        // JSON string
  allowed_tools: string;      // JSON string
  created_at: string;
  updated_at: string;
}

export interface SourceRow {
  id: string;
  name: string;
  path: string;
  type: string;
  tool: string;
  enabled: number;            // SQLite stores booleans as 0/1
  last_scanned: string | null;
  created_at: string;
}

export interface SyncTargetRow {
  id: string;
  skill_id: string;
  target_dir: string;
  tool: string;
  status: string;
  link_type: string | null;
  target_path: string | null;
  target_hash: string | null;
  checked_at: string;
}

/**
 * Parsed frontmatter result from a SKILL.md file.
 */
export interface ParsedSkill {
  name: string;
  version: string | null;
  description: string;
  composes_with: string[];
  spawned_by: string[];
  owns_directories: string[];
  owns_patterns: string[];
  shared_read: string[];
  allowed_tools: string[];
  source_format: 'claude' | 'cursor' | 'unknown';
  rawContent: string;
}
