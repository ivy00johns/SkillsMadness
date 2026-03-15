import { Router } from 'express';
import { getSkills, getSkillById } from '../services/indexer.js';
import { scanSource, scanAllSources } from '../services/scanner.js';
import { getDb } from '../db/connection.js';
import { broadcast } from '../services/watcher.js';
import type { SourceRow } from '../types/index.js';

const router = Router();

/**
 * GET /api/skills
 * Query params: ?type=&category=&source_id=&search=
 */
router.get('/', (req, res) => {
  try {
    const { type, category, source_id, search } = req.query;

    const skills = getSkills({
      type: type as string | undefined,
      category: category as string | undefined,
      source_id: source_id as string | undefined,
      search: search as string | undefined,
    });

    res.json({ skills, total: skills.length });
  } catch (err) {
    console.error('[skills] Error listing skills:', err);
    res.status(500).json({ error: 'Failed to list skills', details: String(err) });
  }
});

/**
 * GET /api/skills/:id
 */
router.get('/:id', (req, res) => {
  try {
    const skill = getSkillById(req.params.id);
    if (!skill) {
      return res.status(404).json({ error: 'Skill not found' });
    }
    res.json({ skill });
  } catch (err) {
    console.error('[skills] Error getting skill:', err);
    res.status(500).json({ error: 'Failed to get skill', details: String(err) });
  }
});

/**
 * POST /api/skills/rescan
 * Body: { source_id?: string }
 */
router.post('/rescan', async (req, res) => {
  try {
    const { source_id } = req.body || {};

    let stats;

    if (source_id) {
      const db = getDb();
      const source = db.prepare('SELECT * FROM sources WHERE id = ?').get(source_id) as SourceRow | undefined;
      if (!source) {
        return res.status(404).json({ error: 'Source not found' });
      }
      stats = await scanSource(source.id, source.path);
      broadcast({ type: 'scan:complete', source_id, stats });
    } else {
      stats = await scanAllSources();
      broadcast({ type: 'scan:complete', source_id: 'all', stats });
    }

    res.json(stats);
  } catch (err) {
    console.error('[skills] Error rescanning:', err);
    res.status(500).json({ error: 'Failed to rescan', details: String(err) });
  }
});

export { router as skillsRouter };
