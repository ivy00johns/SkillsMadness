// Custom D3 cluster force — pulls nodes toward the centroid of their cluster group.
// Each category gets a centroid position arranged in a circle around center.

import type { D3Node, ClusterCentroid } from '../types';

/**
 * Computes centroid positions for each cluster arranged in a circle.
 * Returns a map from cluster name → { x, y }.
 */
export function computeClusterCentroids(
  clusters: string[],
  width: number,
  height: number,
  radius?: number
): Map<string, ClusterCentroid> {
  const cx = width / 2;
  const cy = height / 2;
  const r = radius ?? Math.min(width, height) * 0.3;
  const centroids = new Map<string, ClusterCentroid>();
  const n = clusters.length;

  clusters.forEach((cluster, i) => {
    // Start at top (-π/2) so first cluster is at top center
    const angle = (2 * Math.PI * i) / n - Math.PI / 2;
    centroids.set(cluster, {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
      cluster,
    });
  });

  return centroids;
}

/**
 * Custom D3 force that pulls nodes toward their cluster centroid.
 * Compatible with d3-force simulation tick cycle.
 *
 * Usage:
 *   simulation.force('cluster', clusterForce(centroids, 0.3))
 */
export function clusterForce(
  centroids: Map<string, ClusterCentroid>,
  strength: number = 0.3
) {
  let nodes: D3Node[] = [];

  function force(alpha: number) {
    for (const node of nodes) {
      const centroid = centroids.get(node.cluster);
      if (!centroid) continue;

      const dx = centroid.x - (node.x ?? 0);
      const dy = centroid.y - (node.y ?? 0);

      node.vx = (node.vx ?? 0) + dx * strength * alpha;
      node.vy = (node.vy ?? 0) + dy * strength * alpha;
    }
  }

  force.initialize = function (initNodes: D3Node[]) {
    nodes = initNodes;
  };

  force.strength = function (s?: number) {
    if (s === undefined) return strength;
    strength = s;
    return force;
  };

  return force;
}

/**
 * Determines the dominant sync status across all of a skill's sync targets.
 * Priority: missing > stale > conflict > orphaned > synced > null
 */
export function dominantSyncStatus(syncTargets: { status: string }[]): string | null {
  if (!syncTargets || syncTargets.length === 0) return null;
  const priority = ['missing', 'stale', 'conflict', 'orphaned', 'synced'];
  for (const status of priority) {
    if (syncTargets.some((t) => t.status === status)) return status;
  }
  return syncTargets[0].status;
}

/**
 * Maps sync status to a border color string.
 */
export function syncStatusColor(status: string | null): string {
  switch (status) {
    case 'synced':
      return '#10b981';
    case 'stale':
      return '#f59e0b';
    case 'missing':
      return '#ef4444';
    case 'orphaned':
      return '#8b5cf6';
    case 'conflict':
      return '#f97316';
    default:
      return 'transparent';
  }
}

/**
 * Computes node radius based on connection count.
 * Base 20px, +4px per connection, capped at 48px.
 */
export function nodeRadius(connectionCount: number): number {
  return Math.min(20 + connectionCount * 4, 48);
}
