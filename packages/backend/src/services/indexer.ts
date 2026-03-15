import crypto from 'node:crypto';
import fs from 'node:fs';
import { getDb } from '../db/connection.js';
import type { ParsedSkill, SkillRow, SourceRow, SyncTargetRow } from '../types/index.js';
import type {
  Skill,
  Source,
  SyncTarget,
  SkillType,
  SourceFormat,
  SourceType,
  ToolType,
  SyncStatus,
  LinkType,
} from '@skillsmadness/shared';

/**
 * Compute MD5 hash of content.
 */
export function md5(content: string): string {
  return crypto.createHash('md5').update(content).digest('hex');
}

/**
 * Generate a skill ID from its source path (MD5 hash).
 */
export function skillIdFromPath(sourcePath: string): string {
  return md5(sourcePath);
}

/**
 * Infer category from file path.
 */
export function inferCategory(filePath: string): string {
  const normalized = filePath.toLowerCase();
  if (normalized.includes('/roles/')) return 'roles';
  if (normalized.includes('/meta/')) return 'meta';
  if (normalized.includes('/workflows/')) return 'workflows';
  if (normalized.includes('/contracts/')) return 'contracts';
  return 'standalone';
}

/**
 * Infer skill type from category.
 */
export function inferType(category: string): SkillType {
  const mapping: Record<string, SkillType> = {
    roles: 'role',
    meta: 'meta',
    workflows: 'workflow',
    contracts: 'contract',
    standalone: 'standalone',
  };
  return mapping[category] || 'standalone';
}

/**
 * Upsert a parsed skill into the database.
 */
export function upsertSkill(
  parsed: ParsedSkill,
  sourcePath: string,
  sourceId: string,
): void {
  const db = getDb();
  const id = skillIdFromPath(sourcePath);
  const category = inferCategory(sourcePath);
  const type = inferType(category);
  const contentHash = md5(parsed.rawContent);

  let fileSize = 0;
  let lastModified = new Date().toISOString();
  try {
    const stat = fs.statSync(sourcePath);
    fileSize = stat.size;
    lastModified = stat.mtime.toISOString();
  } catch {
    // File may not exist during testing
  }

  const stmt = db.prepare(`
    INSERT INTO skills (
      id, name, version, description, type, category,
      source_id, source_path, source_format, content_hash,
      last_modified, file_size,
      composes_with, spawned_by, owns_directories,
      owns_patterns, shared_read, allowed_tools,
      updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?,
      ?, ?, ?,
      datetime('now')
    )
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      version = excluded.version,
      description = excluded.description,
      type = excluded.type,
      category = excluded.category,
      source_format = excluded.source_format,
      content_hash = excluded.content_hash,
      last_modified = excluded.last_modified,
      file_size = excluded.file_size,
      composes_with = excluded.composes_with,
      spawned_by = excluded.spawned_by,
      owns_directories = excluded.owns_directories,
      owns_patterns = excluded.owns_patterns,
      shared_read = excluded.shared_read,
      allowed_tools = excluded.allowed_tools,
      updated_at = datetime('now')
  `);

  stmt.run(
    id,
    parsed.name,
    parsed.version,
    parsed.description,
    type,
    category,
    sourceId,
    sourcePath,
    parsed.source_format,
    contentHash,
    lastModified,
    fileSize,
    JSON.stringify(parsed.composes_with),
    JSON.stringify(parsed.spawned_by),
    JSON.stringify(parsed.owns_directories),
    JSON.stringify(parsed.owns_patterns),
    JSON.stringify(parsed.shared_read),
    JSON.stringify(parsed.allowed_tools),
  );
}

/**
 * Remove a skill by its source path.
 */
export function removeSkillByPath(sourcePath: string): string | null {
  const db = getDb();
  const id = skillIdFromPath(sourcePath);
  const existing = db.prepare('SELECT id FROM skills WHERE id = ?').get(id) as { id: string } | undefined;
  if (existing) {
    db.prepare('DELETE FROM skills WHERE id = ?').run(id);
    return id;
  }
  return null;
}

/**
 * Remove all skills belonging to a source.
 */
export function removeSkillsBySource(sourceId: string): number {
  const db = getDb();
  const result = db.prepare('DELETE FROM skills WHERE source_id = ?').run(sourceId);
  return result.changes;
}

/**
 * Get all skill source paths for a given source.
 */
export function getSkillPathsForSource(sourceId: string): string[] {
  const db = getDb();
  const rows = db.prepare('SELECT source_path FROM skills WHERE source_id = ?').all(sourceId) as Array<{ source_path: string }>;
  return rows.map(r => r.source_path);
}

/**
 * Convert a raw SkillRow from the database to the shared Skill type.
 */
export function rowToSkill(row: SkillRow, syncTargets?: SyncTargetRow[]): Skill {
  const targets: SyncTarget[] = (syncTargets || []).map(st => ({
    target_dir: st.target_dir,
    tool: st.tool as 'claude' | 'cursor',
    status: st.status as SyncStatus,
    link_type: st.link_type as LinkType | null,
    target_path: st.target_path,
    target_hash: st.target_hash,
  }));

  return {
    id: row.id,
    name: row.name,
    version: row.version,
    description: row.description || '',
    type: row.type as SkillType,
    category: row.category,
    composes_with: safeJsonParse(row.composes_with),
    spawned_by: safeJsonParse(row.spawned_by),
    owns_directories: safeJsonParse(row.owns_directories),
    owns_patterns: safeJsonParse(row.owns_patterns),
    shared_read: safeJsonParse(row.shared_read),
    allowed_tools: safeJsonParse(row.allowed_tools),
    source_path: row.source_path,
    source_id: row.source_id,
    source_format: row.source_format as SourceFormat,
    content_hash: row.content_hash,
    last_modified: row.last_modified,
    file_size: row.file_size,
    sync_targets: targets,
  };
}

/**
 * Convert a raw SourceRow to the shared Source type.
 */
export function rowToSource(row: SourceRow, skillCount: number): Source {
  return {
    id: row.id,
    name: row.name,
    path: row.path,
    type: row.type as SourceType,
    tool: row.tool as ToolType,
    enabled: row.enabled === 1,
    last_scanned: row.last_scanned,
    skill_count: skillCount,
  };
}

/**
 * Get a skill by ID with its sync targets.
 */
export function getSkillById(id: string): Skill | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM skills WHERE id = ?').get(id) as SkillRow | undefined;
  if (!row) return null;

  const syncRows = db.prepare('SELECT * FROM sync_targets WHERE skill_id = ?').all(id) as SyncTargetRow[];
  return rowToSkill(row, syncRows);
}

/**
 * Get all skills with optional filtering.
 */
export function getSkills(filters?: {
  type?: string;
  category?: string;
  source_id?: string;
  search?: string;
}): Skill[] {
  const db = getDb();
  let sql = 'SELECT * FROM skills WHERE 1=1';
  const params: unknown[] = [];

  if (filters?.type) {
    sql += ' AND type = ?';
    params.push(filters.type);
  }
  if (filters?.category) {
    sql += ' AND category = ?';
    params.push(filters.category);
  }
  if (filters?.source_id) {
    sql += ' AND source_id = ?';
    params.push(filters.source_id);
  }
  if (filters?.search) {
    sql += ' AND (name LIKE ? OR description LIKE ?)';
    const term = `%${filters.search}%`;
    params.push(term, term);
  }

  sql += ' ORDER BY name ASC';

  const rows = db.prepare(sql).all(...params) as SkillRow[];

  // Batch-fetch all sync targets for these skills
  const skillIds = rows.map(r => r.id);
  const syncMap = new Map<string, SyncTargetRow[]>();

  if (skillIds.length > 0) {
    const allSync = db.prepare(
      `SELECT * FROM sync_targets WHERE skill_id IN (${skillIds.map(() => '?').join(',')})`
    ).all(...skillIds) as SyncTargetRow[];

    for (const st of allSync) {
      const arr = syncMap.get(st.skill_id) || [];
      arr.push(st);
      syncMap.set(st.skill_id, arr);
    }
  }

  return rows.map(row => rowToSkill(row, syncMap.get(row.id) || []));
}

/**
 * Get all sources with computed skill counts.
 */
export function getSources(): Source[] {
  const db = getDb();
  const rows = db.prepare(`
    SELECT s.*, COALESCE(c.cnt, 0) as skill_count
    FROM sources s
    LEFT JOIN (SELECT source_id, COUNT(*) as cnt FROM skills GROUP BY source_id) c
    ON s.id = c.source_id
    ORDER BY s.name ASC
  `).all() as Array<SourceRow & { skill_count: number }>;

  return rows.map(row => rowToSource(row, row.skill_count));
}

/**
 * Get a source by ID.
 */
export function getSourceById(id: string): Source | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM sources WHERE id = ?').get(id) as SourceRow | undefined;
  if (!row) return null;

  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM skills WHERE source_id = ?').get(id) as { cnt: number };
  return rowToSource(row, countRow.cnt);
}

function safeJsonParse(str: string | null | undefined): string[] {
  if (!str) return [];
  try {
    const result = JSON.parse(str);
    return Array.isArray(result) ? result : [];
  } catch {
    return [];
  }
}
