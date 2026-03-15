import { getDb } from './connection.js';
import {
  CREATE_SOURCES_TABLE,
  CREATE_SKILLS_TABLE,
  CREATE_SYNC_TARGETS_TABLE,
  CREATE_INDEXES,
} from './schema.js';

/**
 * Run all migrations to ensure schema exists.
 * Idempotent — safe to call on every startup.
 */
export function runMigrations(): void {
  const db = getDb();

  console.log('[migrations] Ensuring schema exists...');

  db.exec(CREATE_SOURCES_TABLE);
  db.exec(CREATE_SKILLS_TABLE);
  db.exec(CREATE_SYNC_TARGETS_TABLE);

  for (const indexSql of CREATE_INDEXES) {
    db.exec(indexSql);
  }

  console.log('[migrations] Schema ready.');
}
