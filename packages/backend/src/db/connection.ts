import Database from 'better-sqlite3';
import { getDbPath } from '../utils/paths.js';

let db: Database.Database | null = null;

/**
 * Get or create the SQLite database connection.
 * Uses WAL mode for better concurrent read performance.
 */
export function getDb(): Database.Database {
  if (!db) {
    const dbPath = getDbPath();
    console.log(`[db] Opening database at ${dbPath}`);
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
  }
  return db;
}

/**
 * Close the database connection.
 */
export function closeDb(): void {
  if (db) {
    db.close();
    db = null;
  }
}
