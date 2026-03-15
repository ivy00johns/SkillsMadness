import { getSkills } from './indexer.js';
import type {
  GraphData,
  GraphNode,
  GraphEdge,
  GraphCluster,
} from '@skillsmadness/shared';
import { CATEGORY_COLORS } from '@skillsmadness/shared';

/**
 * Build graph data from indexed skills.
 * Resolves edges by matching composes_with/spawned_by names to known skill names.
 * Unresolved references are silently dropped.
 */
export function buildGraph(filters?: {
  source_id?: string;
  type?: string;
}): GraphData {
  const skills = getSkills(filters);

  // Build a set of known skill names for edge resolution
  const knownNames = new Set(skills.map(s => s.name));

  // Build nodes
  const nodes: GraphNode[] = skills.map(skill => ({
    id: skill.name,
    skill,
    cluster: skill.category,
  }));

  // Build edges — only include edges where both endpoints exist
  const edges: GraphEdge[] = [];
  const seenEdges = new Set<string>();

  for (const skill of skills) {
    for (const target of skill.composes_with) {
      if (knownNames.has(target)) {
        const edgeKey = `${skill.name}->composes_with->${target}`;
        if (!seenEdges.has(edgeKey)) {
          seenEdges.add(edgeKey);
          edges.push({
            source: skill.name,
            target,
            type: 'composes_with',
          });
        }
      }
    }

    for (const target of skill.spawned_by) {
      if (knownNames.has(target)) {
        const edgeKey = `${skill.name}->spawned_by->${target}`;
        if (!seenEdges.has(edgeKey)) {
          seenEdges.add(edgeKey);
          edges.push({
            source: skill.name,
            target,
            type: 'spawned_by',
          });
        }
      }
    }
  }

  // Build clusters from categories
  const clusterMap = new Map<string, number>();
  for (const skill of skills) {
    clusterMap.set(skill.category, (clusterMap.get(skill.category) || 0) + 1);
  }

  const clusters: GraphCluster[] = Array.from(clusterMap.entries()).map(([category, count]) => ({
    id: category,
    label: category.charAt(0).toUpperCase() + category.slice(1),
    color: CATEGORY_COLORS[category] || '#6b7280',
    nodeCount: count,
  }));

  return { nodes, edges, clusters };
}
