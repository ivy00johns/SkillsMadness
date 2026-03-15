import fs from 'node:fs';
import { glob } from 'glob';
import { parseSkillMd } from './parser.js';
import { upsertSkill, getSkillPathsForSource, removeSkillByPath, md5 } from './indexer.js';
import { getDb } from '../db/connection.js';
import { expandHome, pathExists } from '../utils/paths.js';
import type { ScanStats } from '@skillsmadness/shared';

/**
 * Scan a source directory for SKILL.md files, parse them, and index in SQLite.
 * Returns scan statistics.
 */
export async function scanSource(sourceId: string, sourcePath: string): Promise<ScanStats> {
  const resolvedPath = expandHome(sourcePath);
  const stats: ScanStats = { scanned: 0, added: 0, updated: 0, removed: 0 };

  if (!pathExists(resolvedPath)) {
    console.log(`[scanner] Source path does not exist: ${resolvedPath}`);
    return stats;
  }

  console.log(`[scanner] Scanning ${resolvedPath} for SKILL.md files...`);

  // Find all SKILL.md files up to depth 3
  const files = await glob('**/SKILL.md', {
    cwd: resolvedPath,
    maxDepth: 3,
    ignore: ['**/node_modules/**', '**/.git/**'],
    absolute: true,
  });

  stats.scanned = files.length;
  console.log(`[scanner] Found ${files.length} SKILL.md files`);

  // Track existing skill paths to detect removals
  const existingPaths = new Set(getSkillPathsForSource(sourceId));
  const foundPaths = new Set<string>();

  const db = getDb();

  for (const filePath of files) {
    foundPaths.add(filePath);

    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const contentHash = md5(content);

      // Check if skill already exists and if content changed
      const existingRow = db.prepare(
        'SELECT content_hash FROM skills WHERE source_path = ?'
      ).get(filePath) as { content_hash: string } | undefined;

      const parsed = parseSkillMd(content, filePath);
      upsertSkill(parsed, filePath, sourceId);

      if (!existingRow) {
        stats.added++;
      } else if (existingRow.content_hash !== contentHash) {
        stats.updated++;
      }
    } catch (err) {
      console.error(`[scanner] Error parsing ${filePath}:`, err);
    }
  }

  // Remove skills that no longer exist on disk
  for (const existingPath of existingPaths) {
    if (!foundPaths.has(existingPath)) {
      removeSkillByPath(existingPath);
      stats.removed++;
    }
  }

  // Update source last_scanned timestamp
  db.prepare('UPDATE sources SET last_scanned = datetime(\'now\') WHERE id = ?').run(sourceId);

  console.log(`[scanner] Scan complete: +${stats.added} added, ~${stats.updated} updated, -${stats.removed} removed`);

  return stats;
}

/**
 * Scan all enabled sources.
 */
export async function scanAllSources(): Promise<ScanStats> {
  const db = getDb();
  const sources = db.prepare('SELECT id, path FROM sources WHERE enabled = 1').all() as Array<{ id: string; path: string }>;

  const totals: ScanStats = { scanned: 0, added: 0, updated: 0, removed: 0 };

  for (const source of sources) {
    const stats = await scanSource(source.id, source.path);
    totals.scanned += stats.scanned;
    totals.added += stats.added;
    totals.updated += stats.updated;
    totals.removed += stats.removed;
  }

  return totals;
}
