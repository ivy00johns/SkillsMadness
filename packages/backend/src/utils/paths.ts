import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

/**
 * Expand ~ to the user's home directory.
 */
export function expandHome(p: string): string {
  if (p.startsWith('~/') || p === '~') {
    return path.join(os.homedir(), p.slice(1));
  }
  return p;
}

/**
 * Resolve symlinks to their real path. Returns the original path if it doesn't exist.
 */
export function resolveSymlink(p: string): string {
  try {
    return fs.realpathSync(p);
  } catch {
    return p;
  }
}

/**
 * Get the SkillsMadness data directory (~/.skillsmadness/).
 * Creates it if it doesn't exist.
 */
export function getDataDir(): string {
  const dir = expandHome('~/.skillsmadness');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

/**
 * Get the database file path (~/.skillsmadness/skills.db).
 */
export function getDbPath(): string {
  return path.join(getDataDir(), 'skills.db');
}

/**
 * Check if a path is a symlink.
 */
export function isSymlink(p: string): boolean {
  try {
    const stats = fs.lstatSync(p);
    return stats.isSymbolicLink();
  } catch {
    return false;
  }
}

/**
 * Check if a path exists (file or directory).
 */
export function pathExists(p: string): boolean {
  try {
    fs.accessSync(p);
    return true;
  } catch {
    return false;
  }
}

/**
 * Get the skill directory (parent of SKILL.md).
 */
export function getSkillDir(skillMdPath: string): string {
  return path.dirname(skillMdPath);
}

/**
 * Get the skill name from the directory containing SKILL.md.
 */
export function getSkillNameFromPath(skillMdPath: string): string {
  return path.basename(path.dirname(skillMdPath));
}
