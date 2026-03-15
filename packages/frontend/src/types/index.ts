// Frontend-only types — UI state, view modes, etc.
// Shared domain types are imported from @skillsmadness/shared

export type ViewMode = 'graph' | 'list' | 'sync';

export type SortColumn = 'name' | 'type' | 'category' | 'version' | 'source' | 'sync';

export type SortDirection = 'asc' | 'desc';

export interface FilterState {
  categories: string[];
  types: string[];
  syncStatuses: string[];
}

export interface UIState {
  view: ViewMode;
  selectedSkillId: string | null;
  hoveredSkillId: string | null;
  searchQuery: string;
  filters: FilterState;
  sortColumn: SortColumn;
  sortDirection: SortDirection;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

// D3-extended node type for the force simulation
// Must satisfy d3.SimulationNodeDatum interface
export interface D3Node {
  index?: number;         // assigned by D3 simulation
  id: string;            // GraphNode.id = skill.name (used for edge resolution)
  skillId: string;       // skill.id hash (used for React selection state)
  skillName: string;
  cluster: string;
  color: string;
  radius: number;
  connectionCount: number;
  syncStatus: string | null; // dominant sync status across targets
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  fx?: number | null;
  fy?: number | null;
}

export interface D3Edge {
  source: D3Node | string;
  target: D3Node | string;
  type: 'composes_with' | 'spawned_by';
}

export interface ClusterCentroid {
  x: number;
  y: number;
  cluster: string;
}
