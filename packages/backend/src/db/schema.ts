/**
 * SQL schema definitions matching the design spec section 6.
 */

export const CREATE_SOURCES_TABLE = `
CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK(type IN ('repo', 'global', 'project')),
  tool TEXT NOT NULL CHECK(tool IN ('claude', 'cursor', 'generic')),
  enabled INTEGER NOT NULL DEFAULT 1,
  last_scanned TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
)`;

export const CREATE_SKILLS_TABLE = `
CREATE TABLE IF NOT EXISTS skills (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  version TEXT,
  description TEXT,
  type TEXT NOT NULL,
  category TEXT NOT NULL,
  source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  source_path TEXT NOT NULL UNIQUE,
  source_format TEXT NOT NULL CHECK(source_format IN ('claude', 'cursor', 'unknown')),
  content_hash TEXT NOT NULL,
  last_modified TEXT NOT NULL,
  file_size INTEGER NOT NULL,

  -- JSON fields for arrays
  composes_with TEXT DEFAULT '[]',
  spawned_by TEXT DEFAULT '[]',
  owns_directories TEXT DEFAULT '[]',
  owns_patterns TEXT DEFAULT '[]',
  shared_read TEXT DEFAULT '[]',
  allowed_tools TEXT DEFAULT '[]',

  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
)`;

export const CREATE_SYNC_TARGETS_TABLE = `
CREATE TABLE IF NOT EXISTS sync_targets (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  target_dir TEXT NOT NULL,
  tool TEXT NOT NULL CHECK(tool IN ('claude', 'cursor')),
  status TEXT NOT NULL CHECK(status IN ('synced', 'stale', 'missing', 'orphaned', 'conflict')),
  link_type TEXT CHECK(link_type IN ('symlink', 'copy')),
  target_path TEXT,
  target_hash TEXT,
  checked_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(skill_id, target_dir)
)`;

export const CREATE_INDEXES = [
  `CREATE INDEX IF NOT EXISTS idx_skills_source ON skills(source_id)`,
  `CREATE INDEX IF NOT EXISTS idx_skills_name ON skills(name)`,
  `CREATE INDEX IF NOT EXISTS idx_skills_type ON skills(type)`,
  `CREATE INDEX IF NOT EXISTS idx_sync_skill ON sync_targets(skill_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sync_status ON sync_targets(status)`,
];
