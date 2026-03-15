import { useEffect, useRef, useCallback, type RefObject } from 'react';
import * as d3 from 'd3';
import type { GraphData } from '@skillsmadness/shared';
import { CATEGORY_COLORS } from '@skillsmadness/shared';
import type { D3Node, D3Edge } from '../../types';
import {
  computeClusterCentroids,
  clusterForce,
  dominantSyncStatus,
  nodeRadius,
  syncStatusColor,
} from '../../utils/graphLayout';
import { zoomBehaviorMap } from './graphZoom';

interface UseGraphSimulationOptions {
  svgRef: RefObject<SVGSVGElement | null>;
  graphData: GraphData | null;
  width: number;
  height: number;
  onNodeClick: (skillId: string, skillName: string) => void;
  hoveredId: string | null;
  selectedId: string | null;
  matchedIds: Set<string>;
  hasSearch: boolean;
}

export function useGraphSimulation({
  svgRef,
  graphData,
  width,
  height,
  onNodeClick,
  hoveredId,
  selectedId,
  matchedIds,
  hasSearch,
}: UseGraphSimulationOptions) {
  const simulationRef = useRef<d3.Simulation<D3Node, D3Edge> | null>(null);
  const edgesRef = useRef<D3Edge[]>([]);

  // Rebuild the entire D3 graph when graphData changes
  useEffect(() => {
    if (!svgRef.current || !graphData || width === 0 || height === 0) return;

    const svg = d3.select(svgRef.current);

    // Clear previous content
    svg.selectAll('*').remove();

    if (graphData.nodes.length === 0) return;

    // --- Build D3 node/edge arrays ---
    const connectionCount = new Map<string, number>();
    for (const edge of graphData.edges) {
      connectionCount.set(edge.source, (connectionCount.get(edge.source) ?? 0) + 1);
      connectionCount.set(edge.target, (connectionCount.get(edge.target) ?? 0) + 1);
    }

    const d3Nodes: D3Node[] = graphData.nodes.map((n) => ({
      id: n.id,
      skillId: n.skill.id,
      skillName: n.skill.name,
      cluster: n.cluster,
      color: CATEGORY_COLORS[n.cluster] ?? '#94a3b8',
      radius: nodeRadius(connectionCount.get(n.id) ?? 0),
      connectionCount: connectionCount.get(n.id) ?? 0,
      syncStatus: dominantSyncStatus(n.skill.sync_targets),
      x: n.x ?? width / 2 + (Math.random() - 0.5) * 100,
      y: n.y ?? height / 2 + (Math.random() - 0.5) * 100,
    }));

    const nodeById = new Map<string, D3Node>(d3Nodes.map((n) => [n.id, n]));

    const d3Edges: D3Edge[] = graphData.edges
      .map((e) => ({
        source: nodeById.get(e.source) ?? e.source,
        target: nodeById.get(e.target) ?? e.target,
        type: e.type,
      }))
      .filter(
        (e) => typeof e.source !== 'string' && typeof e.target !== 'string'
      ) as D3Edge[];

    edgesRef.current = d3Edges;

    // --- Cluster centroids ---
    const clusterNames = [...new Set(d3Nodes.map((n) => n.cluster))].sort();
    const centroids = computeClusterCentroids(clusterNames, width, height);

    // --- Simulation ---
    if (simulationRef.current) {
      simulationRef.current.stop();
    }

    const simulation = d3
      .forceSimulation<D3Node, D3Edge>(d3Nodes)
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('charge', d3.forceManyBody<D3Node>().strength(-200))
      .force(
        'collide',
        d3.forceCollide<D3Node>().radius((n) => n.radius + 8)
      )
      .force(
        'link',
        d3
          .forceLink<D3Node, D3Edge>(d3Edges)
          .id((n) => n.id)
          .distance(100)
      )
      .force('cluster', clusterForce(centroids, 0.3))
      .alphaDecay(0.02);

    simulationRef.current = simulation;

    // --- SVG structure ---
    const g = svg.append('g').attr('class', 'graph-root');

    // Cluster hull backgrounds
    const clusterGroupsData = clusterNames.map((name) => ({
      name,
      color: CATEGORY_COLORS[name] ?? '#94a3b8',
    }));

    const hullGroup = g.append('g').attr('class', 'hulls');
    const hullPaths = hullGroup
      .selectAll<SVGPathElement, { name: string; color: string }>('path')
      .data(clusterGroupsData)
      .join('path')
      .attr('class', 'cluster-hull')
      .attr('fill', (d) => d.color)
      .attr('stroke', (d) => d.color);

    // Cluster labels
    const labelGroup = g.append('g').attr('class', 'cluster-labels');
    const clusterLabels = labelGroup
      .selectAll<SVGTextElement, { name: string; color: string }>('text')
      .data(clusterGroupsData)
      .join('text')
      .attr('class', 'cluster-label')
      .attr('text-anchor', 'middle')
      .attr('font-size', '11px')
      .attr('font-weight', '600')
      .attr('letter-spacing', '0.1em')
      .attr('fill', (d) => d.color)
      .attr('fill-opacity', 0.7)
      .attr('pointer-events', 'none')
      .text((d) => d.name.toUpperCase());

    // Edge lines
    const edgeGroup = g.append('g').attr('class', 'edges');
    const edgeLines = edgeGroup
      .selectAll<SVGLineElement, D3Edge>('line')
      .data(d3Edges)
      .join('line')
      .attr('class', 'graph-edge')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', (d) => (d.type === 'composes_with' ? '6,3' : ''))
      .attr('stroke', (d) => {
        const sourceNode = typeof d.source === 'string' ? null : (d.source as D3Node);
        return sourceNode ? sourceNode.color + '4d' : '#ffffff4d';
      });

    // Node groups
    const nodeGroup = g.append('g').attr('class', 'nodes');
    const nodeGroups = nodeGroup
      .selectAll<SVGGElement, D3Node>('g')
      .data(d3Nodes)
      .join('g')
      .attr('class', 'graph-node')
      .style('cursor', 'pointer');

    // Node circles
    nodeGroups
      .append('circle')
      .attr('r', (d) => d.radius)
      .attr('fill', (d) => d.color)
      .attr('fill-opacity', 0.85)
      .attr('stroke', (d) => syncStatusColor(d.syncStatus))
      .attr('stroke-width', (d) => (d.syncStatus ? 2.5 : 0));

    // Node labels
    nodeGroups
      .append('text')
      .attr('class', 'node-label')
      .attr('dy', (d) => d.radius + 13)
      .text((d) => d.skillName)
      .attr('text-anchor', 'middle')
      .attr('font-size', '11px')
      .attr('fill', '#e2e8f0')
      .attr('pointer-events', 'none');

    // --- Zoom & Pan ---
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 3])
      .on('zoom', (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
        g.attr('transform', event.transform.toString());
      });

    svg.call(zoom);
    // Register zoom in WeakMap for programmatic zoom (zoom-to-fit, buttons)
    if (svgRef.current) {
      zoomBehaviorMap.set(svgRef.current, zoom);
    }

    // --- Drag ---
    const drag = d3
      .drag<SVGGElement, D3Node>()
      .on('start', (event: d3.D3DragEvent<SVGGElement, D3Node, D3Node>, d) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event: d3.D3DragEvent<SVGGElement, D3Node, D3Node>, d) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on('end', (event: d3.D3DragEvent<SVGGElement, D3Node, D3Node>, d) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    nodeGroups.call(drag);

    // --- Click ---
    nodeGroups.on('click', (_event: MouseEvent, d: D3Node) => {
      onNodeClick(d.skillId, d.skillName);
    });

    // --- Tick ---
    simulation.on('tick', () => {
      // Update edge positions
      edgeLines
        .attr('x1', (d) => (typeof d.source === 'string' ? 0 : (d.source as D3Node).x ?? 0))
        .attr('y1', (d) => (typeof d.source === 'string' ? 0 : (d.source as D3Node).y ?? 0))
        .attr('x2', (d) => (typeof d.target === 'string' ? 0 : (d.target as D3Node).x ?? 0))
        .attr('y2', (d) => (typeof d.target === 'string' ? 0 : (d.target as D3Node).y ?? 0));

      // Update node positions
      nodeGroups.attr('transform', (d) => `translate(${d.x ?? 0},${d.y ?? 0})`);

      // Update cluster hulls
      hullPaths.attr('d', (cluster) => {
        const clusterNodes = d3Nodes.filter((n) => n.cluster === cluster.name);
        if (clusterNodes.length < 2) {
          const n = clusterNodes[0];
          if (!n) return '';
          const r = n.radius + 24;
          const cx = n.x ?? 0;
          const cy = n.y ?? 0;
          return `M ${cx - r},${cy} a ${r},${r} 0 1,0 ${r * 2},0 a ${r},${r} 0 1,0 ${-r * 2},0`;
        }
        const points: [number, number][] = clusterNodes.map(
          (n) => [n.x ?? 0, n.y ?? 0] as [number, number]
        );
        const hull = d3.polygonHull(points);
        if (!hull) return '';
        return 'M' + hull.map((p) => p.join(',')).join('L') + 'Z';
      });

      // Update cluster label positions
      clusterLabels.attr('transform', (cluster) => {
        const clusterNodes = d3Nodes.filter((n) => n.cluster === cluster.name);
        if (clusterNodes.length === 0) return '';
        const minY = Math.min(...clusterNodes.map((n) => (n.y ?? 0) - n.radius - 28));
        const avgX =
          clusterNodes.reduce((sum, n) => sum + (n.x ?? 0), 0) / clusterNodes.length;
        return `translate(${avgX},${minY})`;
      });
    });

    const svgEl = svgRef.current;
    return () => {
      simulation.stop();
      if (svgEl) zoomBehaviorMap.delete(svgEl);
    };
  }, [graphData, width, height, onNodeClick, svgRef]);

  // Apply hover/selected/search highlighting — separate effect so it doesn't
  // rebuild the whole simulation on every hover change
  const applyHighlighting = useCallback(() => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);
    const nodes = svg.selectAll<SVGGElement, D3Node>('.graph-node');
    const edges = svg.selectAll<SVGLineElement, D3Edge>('.graph-edge');

    if (!hoveredId && !selectedId && !hasSearch) {
      nodes.style('opacity', 1);
      edges.style('opacity', 1);
      return;
    }

    const focusId = hoveredId ?? selectedId;

    if (focusId) {
      // Build a set of connected skillIds using edgesRef (D3 replaces source/target strings
      // with resolved node objects after simulation init)
      const connected = new Set<string>([focusId]);
      for (const edge of edgesRef.current) {
        const srcSkillId = typeof edge.source === 'string'
          ? edge.source
          : (edge.source as D3Node).skillId;
        const tgtSkillId = typeof edge.target === 'string'
          ? edge.target
          : (edge.target as D3Node).skillId;
        if (srcSkillId === focusId) connected.add(tgtSkillId);
        if (tgtSkillId === focusId) connected.add(srcSkillId);
      }

      nodes.style('opacity', (d: D3Node) => (connected.has(d.skillId) ? 1 : 0.15));
      edges.style('opacity', (d: D3Edge) => {
        const src = typeof d.source === 'string' ? d.source : (d.source as D3Node).skillId;
        const tgt = typeof d.target === 'string' ? d.target : (d.target as D3Node).skillId;
        return src === focusId || tgt === focusId ? 1 : 0.08;
      });
    } else if (hasSearch) {
      // matchedIds contains skill.id hashes (same as D3Node.skillId)
      nodes.style('opacity', (d: D3Node) => (matchedIds.has(d.skillId) ? 1 : 0.15));
      edges.style('opacity', (d: D3Edge) => {
        const srcId = typeof d.source === 'string' ? d.source : (d.source as D3Node).skillId;
        const tgtId = typeof d.target === 'string' ? d.target : (d.target as D3Node).skillId;
        return matchedIds.has(srcId) || matchedIds.has(tgtId) ? 0.7 : 0.08;
      });
    }
  }, [hoveredId, selectedId, hasSearch, matchedIds, svgRef]);

  useEffect(() => {
    applyHighlighting();
  }, [applyHighlighting]);

  return { simulationRef };
}
