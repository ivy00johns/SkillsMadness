# SkillsMadness Integration Contracts — v1

## Shared Types
All shared types are defined in `shared/types.ts` (`@skillsmadness/shared`).
Both frontend and backend import from this package. No duplicating types.

## API Contract

### Base URL
Backend: `http://localhost:3001`
Frontend dev proxy: Vite proxies `/api/*` and `/ws` to backend

### Endpoints

#### Skills
- `GET /api/skills?type=&category=&source_id=&search=` → `SkillsResponse`
- `GET /api/skills/:id` → `SkillResponse`
- `POST /api/skills/rescan` body: `{ source_id?: string }` → `ScanStats`

#### Sources
- `GET /api/sources` → `SourcesResponse`
- `POST /api/sources` body: `{ name, path, type, tool, enabled? }` → `SourceResponse`
- `PATCH /api/sources/:id` body: `{ name?, enabled? }` → `SourceResponse`
- `DELETE /api/sources/:id` → `{ success: boolean }`
- `POST /api/sources/:id/scan` → `ScanStats`

#### Sync
- `GET /api/sync/status` → `SyncStatusResponse`
- `POST /api/sync/link` body: `{ skill_id, target_dir, method }` → `SyncLinkResponse`
- `POST /api/sync/unlink` body: `{ skill_id, target_dir }` → `{ success: boolean }`
- `POST /api/sync/bulk` body: `{ actions: SyncBulkAction[] }` → `SyncBulkResponse`

#### Graph
- `GET /api/graph?source_id=&type=` → `GraphResponse`

### WebSocket
- `WS /ws` — native WebSocket (ws library), NOT socket.io
- Frontend connects with `new WebSocket('ws://localhost:3001/ws')` (or via Vite proxy)
- Server pushes `WSEvent` JSON messages
- No client-to-server messages needed for v1

### Error Responses
All errors: `{ error: string, details?: string }` with appropriate HTTP status code.

## Data Layer Contract

### SQLite (better-sqlite3, synchronous)
- Database path: `~/.skillsmadness/skills.db`
- Config path: `~/.skillsmadness/config.json`
- Schema: see spec §6 — 3 tables (sources, skills, sync_targets)
- All array fields stored as JSON strings, parsed on read
- `skill_count` on Source is computed via COUNT join, not stored

### Filesystem Operations
- Scanner: glob `**/SKILL.md` max depth 3, excludes node_modules/.git
- Symlink creation: `fs.symlinkSync(source_skill_dir, target_dir/skill_name)`
- Content hash: MD5 of full SKILL.md file content
- File watcher: chokidar on all source directories, debounce 500ms

## Cross-Cutting Concerns

| Concern | Owner | Notes |
|---------|-------|-------|
| Error handling | Each agent | Backend returns `{ error }`, frontend shows toast/inline |
| Path resolution | Backend | Expand `~` to `os.homedir()`, resolve symlinks with `fs.realpathSync` |
| CORS | Backend | Not needed — same-origin via Vite proxy in dev, Express static in prod |
| Logging | Backend | Console.log for v1 — structured logging is Phase 2 |

## Domain Rules
1. Filesystem is source of truth — SQLite is a read cache
2. Default sync method is symlink, copies supported but discouraged
3. Scanner infers source_format from frontmatter fields (version+owns → claude, disable-model-invocation → cursor)
4. Category inferred from directory path (roles/, meta/, etc.) or defaults to 'standalone'
5. Graph edges resolved by skill name matching, unresolved references silently dropped
