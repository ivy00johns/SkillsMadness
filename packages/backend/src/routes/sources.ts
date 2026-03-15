import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/connection.js';
import { getSources, getSourceById } from '../services/indexer.js';
import { scanSource } from '../services/scanner.js';
import { broadcast } from '../services/watcher.js';
import { expandHome } from '../utils/paths.js';
import type { SourceRow } from '../types/index.js';

const router = Router();

/**
 * GET /api/sources
 */
router.get('/', (_req, res) => {
  try {
    const sources = getSources();
    res.json({ sources });
  } catch (err) {
    console.error('[sources] Error listing sources:', err);
    res.status(500).json({ error: 'Failed to list sources', details: String(err) });
  }
});

/**
 * POST /api/sources
 * Body: { name, path, type, tool, enabled? }
 */
router.post('/', (req, res) => {
  try {
    const { name, path: sourcePath, type, tool, enabled } = req.body;

    if (!name || !sourcePath || !type || !tool) {
      return res.status(400).json({ error: 'Missing required fields: name, path, type, tool' });
    }

    const resolvedPath = expandHome(sourcePath);
    const db = getDb();

    // Check for duplicate path
    const existing = db.prepare('SELECT id FROM sources WHERE path = ?').get(resolvedPath) as { id: string } | undefined;
    if (existing) {
      return res.status(409).json({ error: 'A source with this path already exists' });
    }

    const id = uuidv4();
    db.prepare(`
      INSERT INTO sources (id, name, path, type, tool, enabled)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, name, resolvedPath, type, tool, enabled === false ? 0 : 1);

    const source = getSourceById(id);
    res.status(201).json({ source });
  } catch (err) {
    console.error('[sources] Error creating source:', err);
    res.status(500).json({ error: 'Failed to create source', details: String(err) });
  }
});

/**
 * PATCH /api/sources/:id
 * Body: { name?, enabled? }
 */
router.patch('/:id', (req, res) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM sources WHERE id = ?').get(req.params.id) as SourceRow | undefined;

    if (!existing) {
      return res.status(404).json({ error: 'Source not found' });
    }

    const { name, enabled } = req.body;
    const updates: string[] = [];
    const params: unknown[] = [];

    if (name !== undefined) {
      updates.push('name = ?');
      params.push(name);
    }
    if (enabled !== undefined) {
      updates.push('enabled = ?');
      params.push(enabled ? 1 : 0);
    }

    if (updates.length > 0) {
      params.push(req.params.id);
      db.prepare(`UPDATE sources SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    }

    const source = getSourceById(req.params.id);
    res.json({ source });
  } catch (err) {
    console.error('[sources] Error updating source:', err);
    res.status(500).json({ error: 'Failed to update source', details: String(err) });
  }
});

/**
 * DELETE /api/sources/:id
 */
router.delete('/:id', (req, res) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM sources WHERE id = ?').get(req.params.id) as SourceRow | undefined;

    if (!existing) {
      return res.status(404).json({ error: 'Source not found' });
    }

    // Skills are cascade-deleted by foreign key
    db.prepare('DELETE FROM sources WHERE id = ?').run(req.params.id);

    res.json({ success: true });
  } catch (err) {
    console.error('[sources] Error deleting source:', err);
    res.status(500).json({ error: 'Failed to delete source', details: String(err) });
  }
});

/**
 * POST /api/sources/:id/scan
 */
router.post('/:id/scan', async (req, res) => {
  try {
    const db = getDb();
    const source = db.prepare('SELECT * FROM sources WHERE id = ?').get(req.params.id) as SourceRow | undefined;

    if (!source) {
      return res.status(404).json({ error: 'Source not found' });
    }

    const stats = await scanSource(source.id, source.path);
    broadcast({ type: 'scan:complete', source_id: source.id, stats });

    res.json(stats);
  } catch (err) {
    console.error('[sources] Error scanning source:', err);
    res.status(500).json({ error: 'Failed to scan source', details: String(err) });
  }
});

export { router as sourcesRouter };
