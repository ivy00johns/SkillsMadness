# SkillsMadness — Design Specification

## 1. Overview

SkillsMadness is a web application for visually managing AI agent skill ecosystems across multiple tools (Claude Code, Cursor), repositories, and deployment targets. It provides a graph-first UI showing skill relationships, sync status, and one-click symlink management.

**Architecture:** React SPA (Vite) + Express API server + SQLite index + filesystem as source of truth.

**Primary user:** A developer managing 30+ skills across personal repos, global tool directories (`~/.claude/skills/`, `~/.cursor/`), and 100+ work repos with a team mono repo.

## 2. Core Problem

Skills are Markdown files (SKILL.md) with YAML frontmatter, scattered across:

- **Source repos** (e.g., `~/AI/AllTheSkillsAllTheAgents/skills/`) — where skills are authored
- **Global tool dirs** (`~/.claude/skills/`, `~/.cursor/skills-cursor/`) — where Claude Code and Cursor read them
- **Project-level dirs** (`.claude/skills/` in individual repos) — scoped to a project
- **Work repos** — team mono repo + individual repos with their own skills

Managing this requires manual `ln -s` commands, no visibility into what's linked/stale/missing, no way to see relationships between skills, and different frontmatter formats per tool.

## 3. Tech Stack


| Layer               | Technology                  | Rationale                                                                         |
| ------------------- | --------------------------- | --------------------------------------------------------------------------------- |
| Frontend            | React 18, TypeScript, Vite  | Fast dev, modern tooling                                                          |
| Graph visualization | D3.js (d3-force for layout) | Flexible, proven for force-directed and clustered graphs                          |
| UI styling          | Tailwind CSS                | Utility-first, fast iteration                                                     |
| Backend             | Express.js, TypeScript      | Simple, well-understood, good for API routes                                      |
| Database            | SQLite via better-sqlite3   | Synchronous, no server process, fast reads                                        |
| File watching       | chokidar                    | Cross-platform filesystem watching                                                |
| YAML parsing        | gray-matter                 | Parse SKILL.md frontmatter                                                        |
| WebSocket           | ws                          | Native WebSocket protocol (no socket.io); frontend uses browser `new WebSocket()` |
| Package management  | npm workspaces              | Monorepo with `packages/frontend` and `packages/backend`                          |


## 4. Architecture

```
skillsmadness/
├── package.json                  # npm workspace root
├── packages/
│   ├── frontend/                 # React SPA (Vite)
│   │   ├── src/
│   │   │   ├── components/       # React components
│   │   │   │   ├── Graph/        # D3 graph visualization
│   │   │   │   │   ├── ClusterGraph.tsx       # Main graph component
│   │   │   │   │   ├── GraphNode.tsx          # Individual node rendering
│   │   │   │   │   ├── GraphEdge.tsx          # Edge/relationship rendering
│   │   │   │   │   ├── GraphControls.tsx      # Zoom/filter/layout controls
│   │   │   │   │   └── useGraphSimulation.ts  # D3 force simulation hook
│   │   │   │   ├── DetailPanel/  # Slide-in skill detail
│   │   │   │   │   ├── DetailPanel.tsx        # Container with tabs
│   │   │   │   │   ├── SkillInfo.tsx          # Frontmatter display
│   │   │   │   │   ├── SyncStatus.tsx         # Per-skill sync state
│   │   │   │   │   └── RelationshipList.tsx   # composes_with / spawned_by
│   │   │   │   ├── SyncDashboard/ # Sync management view
│   │   │   │   │   ├── SyncDashboard.tsx      # Main sync view
│   │   │   │   │   ├── SourceCard.tsx         # Per-source status
│   │   │   │   │   └── SyncActions.tsx        # Link/unlink/sync buttons
│   │   │   │   ├── TopBar/       # Search, filters, view toggle
│   │   │   │   │   ├── TopBar.tsx
│   │   │   │   │   ├── SearchInput.tsx
│   │   │   │   │   └── ViewToggle.tsx         # Graph | List | Sync
│   │   │   │   ├── SkillList/    # List/table view alternative
│   │   │   │   │   ├── SkillList.tsx
│   │   │   │   │   └── SkillRow.tsx
│   │   │   │   └── Layout/
│   │   │   │       └── AppShell.tsx           # Top bar + main + detail panel
│   │   │   ├── hooks/
│   │   │   │   ├── useSkills.ts               # Fetch & cache skills data
│   │   │   │   ├── useSync.ts                 # Sync operations
│   │   │   │   ├── useSearch.ts               # Client-side search/filter
│   │   │   │   └── useWebSocket.ts            # Live updates from file watcher
│   │   │   ├── types/
│   │   │   │   └── index.ts                   # Shared TypeScript types
│   │   │   ├── utils/
│   │   │   │   └── graphLayout.ts             # Graph layout helpers
│   │   │   ├── App.tsx
│   │   │   └── main.tsx
│   │   ├── index.html
│   │   ├── vite.config.ts
│   │   ├── tailwind.config.ts
│   │   ├── tsconfig.json
│   │   └── package.json
│   └── backend/                  # Express API server
│       ├── src/
│       │   ├── server.ts                      # Express app entry
│       │   ├── routes/
│       │   │   ├── skills.ts                  # GET /api/skills, GET /api/skills/:id
│       │   │   ├── sources.ts                 # GET/POST/DELETE /api/sources
│       │   │   ├── sync.ts                    # POST /api/sync/link, /unlink, GET /api/sync/status
│       │   │   └── graph.ts                   # GET /api/graph (pre-computed graph data)
│       │   ├── services/
│       │   │   ├── scanner.ts                 # Filesystem scanner
│       │   │   ├── parser.ts                  # SKILL.md frontmatter parser
│       │   │   ├── indexer.ts                 # SQLite indexer
│       │   │   ├── syncManager.ts             # Symlink operations
│       │   │   ├── watcher.ts                 # chokidar file watcher
│       │   │   └── graphBuilder.ts            # Build graph data from indexed skills
│       │   ├── db/
│       │   │   ├── schema.ts                  # SQLite schema definitions
│       │   │   ├── migrations.ts              # Schema migrations
│       │   │   └── connection.ts              # Database connection
│       │   ├── types/
│       │   │   └── index.ts                   # Backend-specific types
│       │   └── utils/
│       │       └── paths.ts                   # Path resolution helpers
│       ├── tsconfig.json
│       └── package.json
├── shared/                       # Shared types — package name: @skillsmadness/shared
│   ├── types.ts                  # All shared interfaces: Skill, Source, SyncTarget, GraphData, API responses
│   ├── package.json              # { "name": "@skillsmadness/shared" }
│   └── tsconfig.json
└── scripts/
    └── dev.sh                    # Start both frontend and backend
```

## 5. Data Model

### 5.1 Skill (parsed from SKILL.md frontmatter)

```typescript
interface Skill {
  id: string;                    // hash of source_path
  name: string;                  // from frontmatter
  version: string | null;        // semver or null
  description: string;           // from frontmatter
  type: SkillType;               // inferred from category/path
  category: string;              // roles, meta, workflows, contracts, standalone

  // Relationship fields
  composes_wit
h: string[];       // skill names
  spawned_by: string[];          // skill names

  // Ownership fields
  owns_directories: string[];
  owns_patterns: string[];
  shared_read: string[];
  allowed_tools: string[];

  // Source info
  source_path: string;           // absolute path to SKILL.md
  source_id: string;             // which configured source this belongs to
  source_format: 'claude' | 'cursor' | 'unknown';

  // Computed fields
  content_hash: string;          // MD5 of file content for drift detection
  last_modified: string;         // ISO timestamp
  file_size: number;

  // Sync state (computed by joining with sync_targets)
  sync_targets: SyncTarget[];
}

type SkillType = 'role' | 'meta' | 'workflow' | 'contract' | 'orchestrator' | 'standalone';

interface SyncTarget {
  target_dir: string;            // e.g., ~/.claude/skills/
  tool: 'claude' | 'cursor';
  status: 'synced' | 'stale' | 'missing' | 'orphaned' | 'conflict';
  link_type: 'symlink' | 'copy' | null;
  target_path: string | null;    // resolved symlink/copy path
  target_hash: string | null;    // content hash at target
}
```

### 5.2 Source (configured skill directory)

```typescript
interface Source {
  id: string;
  name: string;                  // display name
  path: string;                  // absolute path
  type: 'repo' | 'global' | 'project';
  tool: 'claude' | 'cursor' | 'generic';
  enabled: boolean;
  last_scanned: string | null;
  skill_count: number;            // computed at query time: SELECT count(*) FROM skills WHERE source_id = ?
}
```

### 5.3 Graph Data (computed for visualization)

```typescript
interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  clusters: GraphCluster[];
}

interface GraphNode {
  id: string;                    // skill.name (NOT skill.id hash) — used as key for edge resolution
  skill: Skill;
  cluster: string;               // category name
  x?: number;
  y?: number;
}

interface GraphEdge {
  source: string;                // skill name (matches GraphNode.id)
  target: string;                // skill name (matches GraphNode.id)
  type: 'composes_with' | 'spawned_by';
}

// NOTE: graphBuilder.ts resolves edges by matching composes_with/spawned_by name
// strings against GraphNode.id (which is skill.name). Unresolved names (referencing
// skills not in the current dataset) are silently dropped.

interface GraphCluster {
  id: string;                    // category name
  label: string;
  color: string;
  nodeCount: number;
}
```

## 6. SQLite Schema

```sql
CREATE TABLE sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK(type IN ('repo', 'global', 'project')),
  tool TEXT NOT NULL CHECK(tool IN ('claude', 'cursor', 'generic')),
  enabled INTEGER NOT NULL DEFAULT 1,
  last_scanned TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE skills (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  version TEXT,
  description TEXT,
  type TEXT NOT NULL,
  category TEXT NOT NULL,
  source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  source_path TEXT NOT NULL UNIQUE,
  source_format TEXT NOT NULL CHECK(source_format IN ('claude', 'cursor', 'unknown')),
  content_hash TEXT NOT NULL,
  last_modified TEXT NOT NULL,
  file_size INTEGER NOT NULL,

  -- JSON fields for arrays
  composes_with TEXT DEFAULT '[]',       -- JSON array
  spawned_by TEXT DEFAULT '[]',          -- JSON array
  owns_directories TEXT DEFAULT '[]',    -- JSON array
  owns_patterns TEXT DEFAULT '[]',       -- JSON array
  shared_read TEXT DEFAULT '[]',         -- JSON array
  allowed_tools TEXT DEFAULT '[]',       -- JSON array

  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE sync_targets (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  target_dir TEXT NOT NULL,
  tool TEXT NOT NULL CHECK(tool IN ('claude', 'cursor')),
  status TEXT NOT NULL CHECK(status IN ('synced', 'stale', 'missing', 'orphaned', 'conflict')),
  link_type TEXT CHECK(link_type IN ('symlink', 'copy')),
  target_path TEXT,
  target_hash TEXT,
  checked_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(skill_id, target_dir)
);

CREATE INDEX idx_skills_source ON skills(source_id);
CREATE INDEX idx_skills_name ON skills(name);
CREATE INDEX idx_skills_type ON skills(type);
CREATE INDEX idx_sync_skill ON sync_targets(skill_id);
CREATE INDEX idx_sync_status ON sync_targets(status);
```

## 7. API Contract

### 7.1 Skills

```
GET /api/skills
  Query params: ?type=role&category=meta&source_id=xxx&search=backend
  Response: { skills: Skill[], total: number }

GET /api/skills/:id
  Response: { skill: Skill }

POST /api/skills/rescan
  Body: { source_id?: string }  // optional, rescan specific source or all
  Response: { scanned: number, added: number, updated: number, removed: number }
```

### 7.2 Sources

```
GET /api/sources
  Response: { sources: Source[] }

POST /api/sources
  Body: { name: string, path: string, type: string, tool: string, enabled?: boolean }
  Response: { source: Source }

PATCH /api/sources/:id
  Body: { name?: string, enabled?: boolean }
  Response: { source: Source }

DELETE /api/sources/:id
  Response: { success: boolean }

POST /api/sources/:id/scan
  Response: { scanned: number, added: number, updated: number, removed: number }
```

### 7.3 Sync

```
GET /api/sync/status
  Response: {
    targets: { tool: string, dir: string, total: number, synced: number, stale: number, missing: number }[],
    skills: { skill_id: string, name: string, targets: SyncTarget[] }[]
  }

POST /api/sync/link
  Body: { skill_id: string, target_dir: string, method: 'symlink' | 'copy' }
  Response: { success: boolean, sync_target: SyncTarget }

POST /api/sync/unlink
  Body: { skill_id: string, target_dir: string }
  Response: { success: boolean }

POST /api/sync/bulk
  Body: { actions: { skill_id: string, target_dir: string, action: 'link' | 'unlink', method?: 'symlink' | 'copy' }[] }
  // method defaults to 'symlink' for 'link' actions if omitted
  Response: { results: { skill_id: string, success: boolean, error?: string }[] }
```

### 7.4 Graph

```
GET /api/graph
  Query params: ?source_id=xxx&type=role
  Response: { nodes: GraphNode[], edges: GraphEdge[], clusters: GraphCluster[] }
```

### 7.5 WebSocket

```
WS /ws
  Server → Client events:
    { type: 'skill:updated', skill: Skill }
    { type: 'skill:added', skill: Skill }
    { type: 'skill:removed', skillId: string }
    { type: 'sync:changed', skillId: string, target: SyncTarget }
    { type: 'scan:complete', source_id: string, stats: ScanStats }
```

## 8. Graph Visualization Details

### 8.1 Clustered Force-Directed Layout

Using D3's `d3-force` with custom forces:

- **Cluster force**: Pulls nodes toward their category centroid (custom force)
- **Collision force**: Prevents node overlap
- **Link force**: Edges between connected skills (composes_with, spawned_by)
- **Charge force**: Repels unconnected nodes (many-body)
- **Center force**: Keeps graph centered in viewport

### 8.2 Visual Encoding


| Element            | Encoding                                                                       |
| ------------------ | ------------------------------------------------------------------------------ |
| Node size          | Base 20px, +4px per connection (more connected = larger)                       |
| Node color         | By category: roles=#10b981, meta=#f59e0b, workflows=#c084fc, contracts=#4a9eff |
| Node border        | Sync status: green=synced, yellow=stale, red=missing, none=not tracked         |
| Cluster background | Soft transparent fill matching category color                                  |
| Edge style         | Solid for spawned_by, dashed for composes_with                                 |
| Edge color         | Inherit from source node, 30% opacity                                          |


### 8.3 Interactions

- **Hover node**: Highlight node + all connected nodes/edges, dim others
- **Click node**: Open detail panel, highlight relationships
- **Drag node**: Move within simulation
- **Zoom/pan**: Mouse wheel + drag on background
- **Click cluster label**: Collapse/expand cluster
- **Double-click node**: Navigate to SKILL.md in default editor (optional)

### 8.4 Graph Controls

- Filter by: category, type, tool, sync status
- Search: highlight matching nodes
- Layout: force-directed (default) | manual arrange
- Zoom to fit / zoom to selection
- Toggle edge types: show/hide composes_with, spawned_by

## 9. UI Views

### 9.1 Graph View (default, primary)

Full-screen grouped cluster graph. Top bar with search, filters, view toggle. Detail panel slides in from right on node click.

### 9.2 List View

Table/list of all skills with sortable columns: name, type, category, version, source, sync status. Click row → same detail panel. Search/filter shared with graph view state.

### 9.3 Sync Dashboard View

Two-column layout:

- Left: Global targets (`~/.claude/skills/`, `~/.cursor/`) with sync health bars
- Right: Per-skill sync matrix showing which skills are linked where

Actions: bulk link/unlink, re-scan sources, detect drift.

## 10. Filesystem Scanner

### 10.1 Discovery Strategy

Given a source directory, the scanner:

1. Uses glob `**/SKILL.md` with max depth 3 (covers flat `<source>/<skill>/SKILL.md` and nested `<source>/<category>/<skill>/SKILL.md`). Does NOT recurse deeper — node_modules, .git, etc. are excluded via ignore patterns.
2. Follows symlinks to determine the real source path
3. Parses YAML frontmatter using gray-matter
4. Infers `source_format` from frontmatter fields:
  - Has `version`, `owns`, `allowed_tools` → `claude`
  - Has `disable-model-invocation` or minimal fields → `cursor`
  - Otherwise → `unknown`
5. Computes MD5 content hash for drift detection
6. Upserts into SQLite index

### 10.2 Sync Status Detection

For each configured global target (e.g., `~/.claude/skills/`):

1. List all entries in the target directory
2. For symlinks: resolve target, match to known source paths → `synced` or `stale` (if hash differs)
3. For regular directories: compute hash, compare to source → `copy` + status
4. For source skills not in target → `missing`
5. For target entries not matching any source → `orphaned`

### 10.3 File Watching

chokidar watches all configured source directories for:

- `add`/`change` on `SKILL.md` files → re-parse, re-index, emit WebSocket event
- `unlink` on `SKILL.md` files → remove from index, emit event
- Debounce 500ms to batch rapid changes

## 11. Default Sources (auto-configured on first run)

```json
[
  { "name": "Claude Global Skills", "path": "~/.claude/skills", "type": "global", "tool": "claude" },
  { "name": "Cursor Skills", "path": "~/.cursor/skills-cursor", "type": "global", "tool": "cursor" }
]
```

User can add additional sources through the UI (repo paths, project dirs, etc.).

## 12. Development & Build

### 12.1 Development

```bash
# From repo root
npm install          # installs all workspaces
npm run dev          # starts both frontend (Vite) and backend (tsx watch) concurrently
```

- Frontend: Vite dev server on port 5173, proxies `/api` and `/ws` to backend
- Backend: Express on port 3001, tsx (TypeScript execute) with watch mode
- SQLite database stored at `~/.skillsmadness/skills.db`
- Config stored at `~/.skillsmadness/config.json`

### 12.2 Production Build

```bash
npm run build        # builds frontend (Vite) and backend (tsc)
npm start            # serves built frontend from Express static + API
```

## 13. Key Design Decisions

1. **Filesystem is source of truth** — the SQLite index is a read cache that can be rebuilt from disk at any time. Never write to the filesystem except for symlink operations.
2. **Symlinks over copies** — default sync method is symlink. Copies are supported but discouraged (drift risk).
3. **No authentication** — this is a local-only tool. The API server binds to localhost only.
4. **Monorepo with npm workspaces** — frontend and backend share types through a `shared/` package, single `npm install`.
5. **D3 over a graph library** — more control for the specific clustered layout we need. Libraries like react-flow are optimized for flowcharts, not force-directed cluster graphs.
6. **WebSocket for live updates** — file watcher pushes changes to frontend in real-time, no polling.
7. **Content hashing for drift detection** — MD5 of file content, compared between source and target to detect stale copies.

## 14. File Ownership (for orchestrator agent assignment)


| File/Directory                                | Owner          | Notes                                                                                                |
| --------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------- |
| `shared/types.ts`                             | Backend agent  | Creates first; defines all shared interfaces. Frontend imports via `@skillsmadness/shared`.          |
| `shared/package.json`, `shared/tsconfig.json` | Backend agent  | Workspace package config                                                                             |
| `packages/frontend/src/types/index.ts`        | Frontend agent | Frontend-only types (e.g., UI state). Imports and re-exports from `@skillsmadness/shared` as needed. |
| `packages/backend/src/types/index.ts`         | Backend agent  | Backend-only types (e.g., raw DB row shapes). NOT duplicates of shared types.                        |
| `packages/frontend/`**                        | Frontend agent | All React components, hooks, styles, Vite config                                                     |
| `packages/backend/**`                         | Backend agent  | All Express routes, services, DB layer                                                               |
| `package.json` (root)                         | Backend agent  | Workspace config, scripts                                                                            |
| `scripts/dev.sh`                              | Backend agent  | Dev startup script                                                                                   |


**Import convention:** Both packages import shared types as:

```typescript
import type { Skill, Source, GraphData } from '@skillsmadness/shared';
```

## 15. Acceptance Criteria

1. App starts with `npm run dev` and opens in browser
2. Default sources (Claude global, Cursor) are auto-configured and scanned on first run
3. Graph view shows all discovered skills in clustered layout with correct category grouping
4. Clicking a skill node opens detail panel showing frontmatter fields, relationships, sync status
5. Edges correctly represent composes_with (dashed) and spawned_by (solid) relationships
6. Sync dashboard shows which skills are linked/missing/stale at each global target
7. Can add a new source directory and scan it
8. Can link/unlink a skill to a global target via the UI (creates/removes symlink)
9. File changes in source directories trigger live updates in the graph
10. List view shows all skills in a searchable, sortable table
11. Search/filter works across both graph and list views
12. App handles the user's actual skill ecosystem (~30 skills, 2 global targets, 1 source repo)

