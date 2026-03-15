import { watch, type FSWatcher } from 'chokidar';
import fs from 'node:fs';
import type { WebSocketServer, WebSocket } from 'ws';
import { parseSkillMd } from './parser.js';
import { upsertSkill, removeSkillByPath, getSkillById, skillIdFromPath } from './indexer.js';
import { getDb } from '../db/connection.js';
import { expandHome, pathExists } from '../utils/paths.js';
import type { WSEvent } from '@skillsmadness/shared';
import type { SourceRow } from '../types/index.js';

let fileWatcher: FSWatcher | null = null;
let wss: WebSocketServer | null = null;
let debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * Initialize the file watcher for all enabled source directories.
 */
export function startWatcher(wsServer: WebSocketServer): void {
  wss = wsServer;

  const db = getDb();
  const sources = db.prepare('SELECT * FROM sources WHERE enabled = 1').all() as SourceRow[];

  const paths = sources
    .map(s => expandHome(s.path))
    .filter(p => pathExists(p));

  if (paths.length === 0) {
    console.log('[watcher] No valid source paths to watch');
    return;
  }

  console.log(`[watcher] Watching ${paths.length} source directories for SKILL.md changes`);

  // Watch for SKILL.md files in all source directories
  const watchPatterns = paths.map(p => `${p}/**/SKILL.md`);

  fileWatcher = watch(watchPatterns, {
    ignoreInitial: true,
    ignored: ['**/node_modules/**', '**/.git/**'],
    depth: 3,
    persistent: true,
  });

  fileWatcher.on('add', (filePath: string) => debounced(filePath, () => handleAdd(filePath)));
  fileWatcher.on('change', (filePath: string) => debounced(filePath, () => handleChange(filePath)));
  fileWatcher.on('unlink', (filePath: string) => debounced(filePath, () => handleUnlink(filePath)));

  fileWatcher.on('error', (err: unknown) => {
    console.error('[watcher] Error:', err);
  });
}

/**
 * Stop the file watcher.
 */
export async function stopWatcher(): Promise<void> {
  if (fileWatcher) {
    await fileWatcher.close();
    fileWatcher = null;
  }
  for (const timer of debounceTimers.values()) {
    clearTimeout(timer);
  }
  debounceTimers.clear();
}

/**
 * Debounce file events by 500ms per path.
 */
function debounced(filePath: string, fn: () => void): void {
  const existing = debounceTimers.get(filePath);
  if (existing) clearTimeout(existing);
  debounceTimers.set(filePath, setTimeout(() => {
    debounceTimers.delete(filePath);
    fn();
  }, 500));
}

/**
 * Handle a new SKILL.md file being added.
 */
function handleAdd(filePath: string): void {
  console.log(`[watcher] SKILL.md added: ${filePath}`);
  const sourceId = findSourceForPath(filePath);
  if (!sourceId) return;

  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const parsed = parseSkillMd(content, filePath);
    upsertSkill(parsed, filePath, sourceId);

    const skill = getSkillById(skillIdFromPath(filePath));
    if (skill) {
      broadcast({ type: 'skill:added', skill });
    }
  } catch (err) {
    console.error(`[watcher] Error processing added file ${filePath}:`, err);
  }
}

/**
 * Handle a SKILL.md file being modified.
 */
function handleChange(filePath: string): void {
  console.log(`[watcher] SKILL.md changed: ${filePath}`);
  const sourceId = findSourceForPath(filePath);
  if (!sourceId) return;

  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const parsed = parseSkillMd(content, filePath);
    upsertSkill(parsed, filePath, sourceId);

    const skill = getSkillById(skillIdFromPath(filePath));
    if (skill) {
      broadcast({ type: 'skill:updated', skill });
    }
  } catch (err) {
    console.error(`[watcher] Error processing changed file ${filePath}:`, err);
  }
}

/**
 * Handle a SKILL.md file being removed.
 */
function handleUnlink(filePath: string): void {
  console.log(`[watcher] SKILL.md removed: ${filePath}`);
  const id = skillIdFromPath(filePath);
  const removed = removeSkillByPath(filePath);
  if (removed) {
    broadcast({ type: 'skill:removed', skillId: id });
  }
}

/**
 * Find which source a given file path belongs to.
 */
function findSourceForPath(filePath: string): string | null {
  const db = getDb();
  const sources = db.prepare('SELECT * FROM sources WHERE enabled = 1').all() as SourceRow[];

  for (const source of sources) {
    const sourcePath = expandHome(source.path);
    if (filePath.startsWith(sourcePath)) {
      return source.id;
    }
  }

  console.warn(`[watcher] No matching source found for: ${filePath}`);
  return null;
}

/**
 * Broadcast a WebSocket event to all connected clients.
 */
export function broadcast(event: WSEvent): void {
  if (!wss) return;
  const data = JSON.stringify(event);
  wss.clients.forEach((client: WebSocket) => {
    if (client.readyState === 1 /* WebSocket.OPEN */) {
      client.send(data);
    }
  });
}
