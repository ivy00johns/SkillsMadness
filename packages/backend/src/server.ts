import http from 'node:http';
import express from 'express';
import { WebSocketServer } from 'ws';
import { v4 as uuidv4 } from 'uuid';
import { getDb, closeDb } from './db/connection.js';
import { runMigrations } from './db/migrations.js';
import { expandHome, getDataDir } from './utils/paths.js';
import { skillsRouter } from './routes/skills.js';
import { sourcesRouter } from './routes/sources.js';
import { syncRouter } from './routes/sync.js';
import { graphRouter } from './routes/graph.js';
import { scanAllSources } from './services/scanner.js';
import { startWatcher, stopWatcher } from './services/watcher.js';

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;

const app = express();

// Middleware
app.use(express.json());

// API routes
app.use('/api/skills', skillsRouter);
app.use('/api/sources', sourcesRouter);
app.use('/api/sync', syncRouter);
app.use('/api/graph', graphRouter);

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 404 handler for unknown API routes
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Create HTTP server
const server = http.createServer(app);

// Create WebSocket server on the same HTTP server
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  console.log('[ws] Client connected');
  ws.on('close', () => {
    console.log('[ws] Client disconnected');
  });
  ws.on('error', (err) => {
    console.error('[ws] Client error:', err);
  });
});

/**
 * Auto-configure default sources on first run.
 */
function autoConfigureDefaults(): void {
  const db = getDb();
  const count = db.prepare('SELECT COUNT(*) as cnt FROM sources').get() as { cnt: number };

  if (count.cnt > 0) {
    console.log('[startup] Sources already configured, skipping defaults');
    return;
  }

  console.log('[startup] First run — configuring default sources');

  const defaults = [
    {
      name: 'Claude Global Skills',
      path: expandHome('~/.claude/skills'),
      type: 'global',
      tool: 'claude',
    },
    {
      name: 'Cursor Skills',
      path: expandHome('~/.cursor/skills-cursor'),
      type: 'global',
      tool: 'cursor',
    },
  ];

  const stmt = db.prepare(`
    INSERT INTO sources (id, name, path, type, tool, enabled)
    VALUES (?, ?, ?, ?, ?, 1)
  `);

  for (const def of defaults) {
    stmt.run(uuidv4(), def.name, def.path, def.type, def.tool);
    console.log(`[startup] Added default source: ${def.name} (${def.path})`);
  }
}

/**
 * Start the server.
 */
async function start(): Promise<void> {
  console.log('[startup] SkillsMadness backend starting...');

  // Ensure data directory exists
  getDataDir();

  // Initialize database and run migrations
  runMigrations();

  // Auto-configure default sources
  autoConfigureDefaults();

  // Scan all enabled sources
  console.log('[startup] Scanning all sources...');
  const stats = await scanAllSources();
  console.log(`[startup] Scan complete: ${stats.scanned} scanned, ${stats.added} added, ${stats.updated} updated, ${stats.removed} removed`);

  // Start file watcher
  startWatcher(wss);

  // Start HTTP server
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`[startup] Server listening on http://127.0.0.1:${PORT}`);
    console.log(`[startup] WebSocket available at ws://127.0.0.1:${PORT}/ws`);
  });
}

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n[shutdown] Received SIGINT, shutting down...');
  await stopWatcher();
  closeDb();
  server.close(() => {
    console.log('[shutdown] Server closed');
    process.exit(0);
  });
});

process.on('SIGTERM', async () => {
  console.log('\n[shutdown] Received SIGTERM, shutting down...');
  await stopWatcher();
  closeDb();
  server.close(() => {
    console.log('[shutdown] Server closed');
    process.exit(0);
  });
});

start().catch((err) => {
  console.error('[startup] Fatal error:', err);
  process.exit(1);
});
