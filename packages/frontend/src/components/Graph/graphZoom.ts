/**
 * Shared WeakMap storing D3 zoom behavior instances keyed by SVG element.
 * This allows programmatic zoom (zoom to fit, zoom in/out buttons) to work
 * without circular imports between ClusterGraph and useGraphSimulation.
 */
import * as d3 from 'd3';

export const zoomBehaviorMap = new WeakMap<SVGSVGElement, d3.ZoomBehavior<SVGSVGElement, unknown>>();

export function applyZoomScale(svgEl: SVGSVGElement, factor: number) {
  const zoom = zoomBehaviorMap.get(svgEl);
  if (!zoom) return;
  d3.select(svgEl).transition().duration(250).call(zoom.scaleBy, factor);
}

export function applyZoomTransform(svgEl: SVGSVGElement, transform: d3.ZoomTransform) {
  const zoom = zoomBehaviorMap.get(svgEl);
  if (!zoom) return;
  d3.select(svgEl).transition().duration(500).call(zoom.transform, transform);
}
