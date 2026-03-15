import fs from 'node:fs';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/connection.js';
import { expandHome, isSymlink, pathExists, getSkillDir } from '../utils/paths.js';
import { md5 } from './indexer.js';
import type { SkillRow, SyncTargetRow } from '../types/index.js';
import type { SyncTarget, SyncStatus, LinkType } from '@skillsmadness/shared';

/**
 * Link a skill to a target directory via symlink or copy.
 */
export function linkSkill(
  skillId: string,
  targetDir: string,
  method: LinkType = 'symlink',
): SyncTarget {
  const db = getDb();
  const skill = db.prepare('SELECT * FROM skills WHERE id = ?').get(skillId) as SkillRow | undefined;

  if (!skill) {
    throw new Error(`Skill not found: ${skillId}`);
  }

  const resolvedTargetDir = expandHome(targetDir);
  const skillDir = getSkillDir(skill.source_path);
  const skillName = skill.name;
  const targetPath = path.join(resolvedTargetDir, skillName);

  // Ensure target directory exists
  if (!fs.existsSync(resolvedTargetDir)) {
    fs.mkdirSync(resolvedTargetDir, { recursive: true });
  }

  // Remove existing entry if present
  if (fs.existsSync(targetPath)) {
    const stat = fs.lstatSync(targetPath);
    if (stat.isSymbolicLink()) {
      fs.unlinkSync(targetPath);
    } else if (stat.isDirectory()) {
      fs.rmSync(targetPath, { recursive: true });
    }
  }

  if (method === 'symlink') {
    fs.symlinkSync(skillDir, targetPath);
  } else {
    // Copy the skill directory
    copyDirSync(skillDir, targetPath);
  }

  // Compute target hash
  const targetSkillMd = path.join(targetPath, 'SKILL.md');
  let targetHash: string | null = null;
  if (fs.existsSync(targetSkillMd)) {
    targetHash = md5(fs.readFileSync(targetSkillMd, 'utf-8'));
  }

  // Determine tool from target directory path
  const tool = inferToolFromTargetDir(resolvedTargetDir);

  // Upsert sync_target record
  const syncTarget: SyncTarget = {
    target_dir: resolvedTargetDir,
    tool,
    status: 'synced',
    link_type: method,
    target_path: targetPath,
    target_hash: targetHash,
  };

  db.prepare(`
    INSERT INTO sync_targets (id, skill_id, target_dir, tool, status, link_type, target_path, target_hash, checked_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(skill_id, target_dir) DO UPDATE SET
      status = excluded.status,
      link_type = excluded.link_type,
      target_path = excluded.target_path,
      target_hash = excluded.target_hash,
      checked_at = datetime('now')
  `).run(
    uuidv4(),
    skillId,
    resolvedTargetDir,
    tool,
    'synced',
    method,
    targetPath,
    targetHash,
  );

  return syncTarget;
}

/**
 * Unlink a skill from a target directory.
 */
export function unlinkSkill(skillId: string, targetDir: string): boolean {
  const db = getDb();
  const skill = db.prepare('SELECT * FROM skills WHERE id = ?').get(skillId) as SkillRow | undefined;

  if (!skill) {
    throw new Error(`Skill not found: ${skillId}`);
  }

  const resolvedTargetDir = expandHome(targetDir);
  const targetPath = path.join(resolvedTargetDir, skill.name);

  // Remove from filesystem
  if (fs.existsSync(targetPath)) {
    const stat = fs.lstatSync(targetPath);
    if (stat.isSymbolicLink()) {
      fs.unlinkSync(targetPath);
    } else if (stat.isDirectory()) {
      fs.rmSync(targetPath, { recursive: true });
    }
  }

  // Remove sync_target record
  db.prepare('DELETE FROM sync_targets WHERE skill_id = ? AND target_dir = ?')
    .run(skillId, resolvedTargetDir);

  return true;
}

/**
 * Check sync status for all known target directories.
 */
export function checkSyncStatus(): {
  targets: Array<{ tool: string; dir: string; total: number; synced: number; stale: number; missing: number }>;
  skills: Array<{ skill_id: string; name: string; targets: SyncTarget[] }>;
} {
  const db = getDb();

  // Get all sync targets grouped by target_dir
  const allSyncTargets = db.prepare('SELECT * FROM sync_targets').all() as SyncTargetRow[];

  // Re-check each sync target's actual status
  for (const st of allSyncTargets) {
    const actualStatus = checkTargetStatus(st);
    if (actualStatus !== st.status) {
      db.prepare('UPDATE sync_targets SET status = ?, checked_at = datetime(\'now\') WHERE id = ?')
        .run(actualStatus, st.id);
      st.status = actualStatus;
    }
  }

  // Build target summaries
  const targetMap = new Map<string, { tool: string; dir: string; total: number; synced: number; stale: number; missing: number }>();

  for (const st of allSyncTargets) {
    if (!targetMap.has(st.target_dir)) {
      targetMap.set(st.target_dir, {
        tool: st.tool,
        dir: st.target_dir,
        total: 0,
        synced: 0,
        stale: 0,
        missing: 0,
      });
    }
    const summary = targetMap.get(st.target_dir)!;
    summary.total++;
    if (st.status === 'synced') summary.synced++;
    else if (st.status === 'stale') summary.stale++;
    else if (st.status === 'missing') summary.missing++;
  }

  // Build per-skill sync info
  const skillMap = new Map<string, { skill_id: string; name: string; targets: SyncTarget[] }>();

  for (const st of allSyncTargets) {
    if (!skillMap.has(st.skill_id)) {
      const skill = db.prepare('SELECT name FROM skills WHERE id = ?').get(st.skill_id) as { name: string } | undefined;
      skillMap.set(st.skill_id, {
        skill_id: st.skill_id,
        name: skill?.name || 'unknown',
        targets: [],
      });
    }
    skillMap.get(st.skill_id)!.targets.push({
      target_dir: st.target_dir,
      tool: st.tool as 'claude' | 'cursor',
      status: st.status as SyncStatus,
      link_type: st.link_type as LinkType | null,
      target_path: st.target_path,
      target_hash: st.target_hash,
    });
  }

  return {
    targets: Array.from(targetMap.values()),
    skills: Array.from(skillMap.values()),
  };
}

/**
 * Check the actual filesystem status of a sync target.
 */
function checkTargetStatus(st: SyncTargetRow): SyncStatus {
  if (!st.target_path) return 'missing';

  if (!pathExists(st.target_path)) {
    return 'missing';
  }

  if (isSymlink(st.target_path)) {
    // Check if symlink target still exists
    try {
      const realPath = fs.realpathSync(st.target_path);
      if (!fs.existsSync(realPath)) return 'missing';

      // Check if content matches
      const targetSkillMd = path.join(st.target_path, 'SKILL.md');
      if (fs.existsSync(targetSkillMd)) {
        const content = fs.readFileSync(targetSkillMd, 'utf-8');
        const hash = md5(content);

        // Get source hash
        const db = getDb();
        const skill = db.prepare('SELECT content_hash FROM skills WHERE id = ?')
          .get(st.skill_id) as { content_hash: string } | undefined;

        if (skill && skill.content_hash === hash) return 'synced';
        return 'stale';
      }
    } catch {
      return 'missing';
    }
  }

  return 'synced';
}

/**
 * Infer tool type from target directory path.
 */
function inferToolFromTargetDir(targetDir: string): 'claude' | 'cursor' {
  if (targetDir.includes('.cursor')) return 'cursor';
  return 'claude';
}

/**
 * Recursively copy a directory.
 */
function copyDirSync(src: string, dest: string): void {
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}
