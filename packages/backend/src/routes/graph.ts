import { Router } from 'express';
import { buildGraph } from '../services/graphBuilder.js';

const router = Router();

/**
 * GET /api/graph
 * Query params: ?source_id=&type=
 */
router.get('/', (req, res) => {
  try {
    const { source_id, type } = req.query;

    const graphData = buildGraph({
      source_id: source_id as string | undefined,
      type: type as string | undefined,
    });

    res.json(graphData);
  } catch (err) {
    console.error('[graph] Error building graph:', err);
    res.status(500).json({ error: 'Failed to build graph', details: String(err) });
  }
});

export { router as graphRouter };
