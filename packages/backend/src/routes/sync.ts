import { Router } from 'express';
import { linkSkill, unlinkSkill, checkSyncStatus } from '../services/syncManager.js';
import { broadcast } from '../services/watcher.js';
import type { SyncBulkAction, LinkType } from '@skillsmadness/shared';

const router = Router();

/**
 * GET /api/sync/status
 */
router.get('/status', (_req, res) => {
  try {
    const status = checkSyncStatus();
    res.json(status);
  } catch (err) {
    console.error('[sync] Error checking status:', err);
    res.status(500).json({ error: 'Failed to check sync status', details: String(err) });
  }
});

/**
 * POST /api/sync/link
 * Body: { skill_id, target_dir, method }
 */
router.post('/link', (req, res) => {
  try {
    const { skill_id, target_dir, method } = req.body;

    if (!skill_id || !target_dir) {
      return res.status(400).json({ error: 'Missing required fields: skill_id, target_dir' });
    }

    const syncTarget = linkSkill(skill_id, target_dir, method || 'symlink');

    broadcast({ type: 'sync:changed', skillId: skill_id, target: syncTarget });

    res.json({ success: true, sync_target: syncTarget });
  } catch (err) {
    console.error('[sync] Error linking skill:', err);
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: 'Failed to link skill', details: message });
  }
});

/**
 * POST /api/sync/unlink
 * Body: { skill_id, target_dir }
 */
router.post('/unlink', (req, res) => {
  try {
    const { skill_id, target_dir } = req.body;

    if (!skill_id || !target_dir) {
      return res.status(400).json({ error: 'Missing required fields: skill_id, target_dir' });
    }

    const success = unlinkSkill(skill_id, target_dir);

    if (success) {
      broadcast({
        type: 'sync:changed',
        skillId: skill_id,
        target: {
          target_dir,
          tool: 'claude',
          status: 'missing',
          link_type: null,
          target_path: null,
          target_hash: null,
        },
      });
    }

    res.json({ success });
  } catch (err) {
    console.error('[sync] Error unlinking skill:', err);
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: 'Failed to unlink skill', details: message });
  }
});

/**
 * POST /api/sync/bulk
 * Body: { actions: SyncBulkAction[] }
 */
router.post('/bulk', (req, res) => {
  try {
    const { actions } = req.body as { actions: SyncBulkAction[] };

    if (!actions || !Array.isArray(actions)) {
      return res.status(400).json({ error: 'Missing required field: actions (array)' });
    }

    const results = actions.map((action) => {
      try {
        if (action.action === 'link') {
          const method: LinkType = action.method || 'symlink';
          linkSkill(action.skill_id, action.target_dir, method);
          return { skill_id: action.skill_id, success: true };
        } else if (action.action === 'unlink') {
          unlinkSkill(action.skill_id, action.target_dir);
          return { skill_id: action.skill_id, success: true };
        } else {
          return { skill_id: action.skill_id, success: false, error: 'Invalid action' };
        }
      } catch (err) {
        return {
          skill_id: action.skill_id,
          success: false,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    });

    res.json({ results });
  } catch (err) {
    console.error('[sync] Error in bulk operation:', err);
    res.status(500).json({ error: 'Failed to process bulk actions', details: String(err) });
  }
});

export { router as syncRouter };
