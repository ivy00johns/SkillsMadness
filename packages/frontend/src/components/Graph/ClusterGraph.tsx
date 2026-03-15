import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as d3 from 'd3';
import type { GraphData } from '@skillsmadness/shared';
import type { FilterState } from '../../types';
import { useGraphSimulation } from './useGraphSimulation';
import { GraphControls } from './GraphControls';
import { applyZoomScale, applyZoomTransform } from './graphZoom';

interface ClusterGraphProps {
  graphData: GraphData | null;
  selectedSkillId: string | null;
  matchedIds: Set<string>;
  hasSearch: boolean;
  filters: FilterState;
  onNodeClick: (skillId: string, skillName: string) => void;
  onFiltersChange: (f: FilterState) => void;
}

export const ClusterGraph: React.FC<ClusterGraphProps> = ({
  graphData,
  selectedSkillId,
  matchedIds,
  hasSearch,
  filters,
  onNodeClick,
  onFiltersChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Observe container size
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setDimensions({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });

    observer.observe(container);
    setDimensions({
      width: container.clientWidth,
      height: container.clientHeight,
    });

    return () => observer.disconnect();
  }, []);

  const handleNodeClick = useCallback(
    (skillId: string, skillName: string) => {
      onNodeClick(skillId, skillName);
    },
    [onNodeClick]
  );

  const { simulationRef } = useGraphSimulation({
    svgRef,
    graphData,
    width: dimensions.width,
    height: dimensions.height,
    onNodeClick: handleNodeClick,
    hoveredId,
    selectedId: selectedSkillId,
    matchedIds,
    hasSearch,
  });

  // Hover: delegate to SVG event listener after simulation builds the DOM
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const handleMouseOver = (e: MouseEvent) => {
      const nodeEl = (e.target as Element).closest('.graph-node');
      if (nodeEl) {
        const datum = d3.select(nodeEl).datum() as { skillId?: string } | undefined;
        if (datum?.skillId) {
          setHoveredId(datum.skillId);
        }
      }
    };

    const handleMouseOut = (e: MouseEvent) => {
      const nodeEl = (e.target as Element).closest('.graph-node');
      if (nodeEl && !nodeEl.contains(e.relatedTarget as Node)) {
        setHoveredId(null);
      }
    };

    svg.addEventListener('mouseover', handleMouseOver);
    svg.addEventListener('mouseout', handleMouseOut);

    return () => {
      svg.removeEventListener('mouseover', handleMouseOver);
      svg.removeEventListener('mouseout', handleMouseOut);
    };
  }, [graphData]); // re-attach after graph rebuild

  const zoomIn = useCallback(() => {
    if (svgRef.current) applyZoomScale(svgRef.current, 1.3);
  }, []);

  const zoomOut = useCallback(() => {
    if (svgRef.current) applyZoomScale(svgRef.current, 0.75);
  }, []);

  const handleZoomFit = useCallback(() => {
    if (!svgRef.current || !graphData || graphData.nodes.length === 0) return;
    const svg = d3.select(svgRef.current);
    const g = svg.select<SVGGElement>('.graph-root');
    if (g.empty()) return;

    const gNode = g.node();
    if (!gNode) return;

    const bbox = gNode.getBBox();
    if (bbox.width === 0 || bbox.height === 0) return;
    const padding = 40;
    const scale = Math.min(
      (dimensions.width - padding * 2) / bbox.width,
      (dimensions.height - padding * 2) / bbox.height,
      1
    );
    const tx = dimensions.width / 2 - scale * (bbox.x + bbox.width / 2);
    const ty = dimensions.height / 2 - scale * (bbox.y + bbox.height / 2);

    applyZoomTransform(svgRef.current, d3.zoomIdentity.translate(tx, ty).scale(scale));
  }, [graphData, dimensions]);

  const isEmpty = !graphData || graphData.nodes.length === 0;

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden bg-[#0a0a1a]">
      <svg
        ref={svgRef}
        className="graph-svg"
        width={dimensions.width}
        height={dimensions.height}
        aria-label="Skill relationship graph"
        role="img"
      />

      {isEmpty && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <p className="text-[#64748b] text-lg mb-2">No skills found</p>
            <p className="text-[#64748b] text-sm">
              Add a source directory to get started
            </p>
          </div>
        </div>
      )}

      <GraphControls
        filters={filters}
        onFiltersChange={onFiltersChange}
        onZoomFit={handleZoomFit}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
      />

      {/* Simulation ref kept alive */}
      {simulationRef && null}
    </div>
  );
};
