/**
 * Integration tests for /api/graph endpoint.
 * Hits the live server at http://localhost:3001.
 */

import assert from 'node:assert/strict';

const BASE = 'http://localhost:3001';

export interface TestResult {
  name: string;
  status: 'pass' | 'fail';
  error?: string;
}

async function runTest(name: string, fn: () => Promise<void>): Promise<TestResult> {
  try {
    await fn();
    console.log(`  PASS  ${name}`);
    return { name, status: 'pass' };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.log(`  FAIL  ${name}`);
    console.log(`        ${error}`);
    return { name, status: 'fail', error };
  }
}

interface GraphNode {
  id: string;
  skill: Record<string, unknown>;
  cluster: string;
}

interface GraphEdge {
  source: string;
  target: string;
  type: string;
}

interface GraphCluster {
  id: string;
  label: string;
  color: string;
  nodeCount: number;
}

interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  clusters: GraphCluster[];
}

export async function runGraphTests(): Promise<TestResult[]> {
  console.log('\n[api-graph] Running graph endpoint tests...');
  const results: TestResult[] = [];

  // ------------------------------------------------------------------ GET /api/graph
  results.push(await runTest('GET /api/graph returns 200', async () => {
    const res = await fetch(`${BASE}/api/graph`);
    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
  }));

  results.push(await runTest('GET /api/graph response has nodes, edges, clusters', async () => {
    const res = await fetch(`${BASE}/api/graph`);
    const body = await res.json() as unknown;
    assert.ok(typeof body === 'object' && body !== null, 'Response must be an object');
    const data = body as Record<string, unknown>;
    assert.ok(Array.isArray(data.nodes), 'nodes must be an array');
    assert.ok(Array.isArray(data.edges), 'edges must be an array');
    assert.ok(Array.isArray(data.clusters), 'clusters must be an array');
  }));

  results.push(await runTest('GET /api/graph nodes.length > 0', async () => {
    const res = await fetch(`${BASE}/api/graph`);
    const data = await res.json() as GraphData;
    assert.ok(data.nodes.length > 0, `Expected nodes.length > 0, got ${data.nodes.length}`);
  }));

  results.push(await runTest('GET /api/graph nodes have id, skill, cluster fields', async () => {
    const res = await fetch(`${BASE}/api/graph`);
    const data = await res.json() as GraphData;
    assert.ok(data.nodes.length > 0, 'Need at least one node');
    for (const node of data.nodes) {
      assert.ok('id' in node, 'Node missing field: id');
      assert.ok('skill' in node, 'Node missing field: skill');
      assert.ok('cluster' in node, 'Node missing field: cluster');
      assert.ok(typeof node.id === 'string', 'Node id must be a string');
      assert.ok(typeof node.skill === 'object' && node.skill !== null, 'Node skill must be an object');
      assert.ok(typeof node.cluster === 'string', 'Node cluster must be a string');
    }
  }));

  results.push(await runTest('GET /api/graph node id matches skill name', async () => {
    const res = await fetch(`${BASE}/api/graph`);
    const data = await res.json() as GraphData;
    assert.ok(data.nodes.length > 0, 'Need at least one node');
    for (const node of data.nodes) {
      const skillName = (node.skill as { name?: string }).name;
      assert.equal(node.id, skillName, `Node id "${node.id}" must equal skill.name "${skillName}"`);
    }
  }));

  results.push(await runTest('GET /api/graph node cluster matches skill category', async () => {
    const res = await fetch(`${BASE}/api/graph`);
    const data = await res.json() as GraphData;
    assert.ok(data.nodes.length > 0, 'Need at least one node');
    for (const node of data.nodes) {
      const skillCategory = (node.skill as { category?: string }).category;
      assert.equal(node.cluster, skillCategory, `Node cluster "${node.cluster}" must match skill.category "${skillCategory}"`);
    }
  }));

  results.push(await runTest('GET /api/graph edges have source, target, type fields', async () => {
    const res = await fetch(`${BASE}/api/graph`);
    const data = await res.json() as GraphData;
    // Edges may be empty if no skills have relationships — only validate structure when present
    for (const edge of data.edges) {
      assert.ok('source' in edge, 'Edge missing field: source');
      assert.ok('target' in edge, 'Edge missing field: target');
      assert.ok('type' in edge, 'Edge missing field: type');
      assert.ok(typeof edge.source === 'string', 'Edge source must be a string');
      assert.ok(typeof edge.target === 'string', 'Edge target must be a string');
      assert.ok(typeof edge.type === 'string', 'Edge type must be a string');
    }
  }));

  results.push(await runTest('GET /api/graph edge type is valid value', async () => {
    const res = await fetch(`${BASE}/api/graph`);
    const data = await res.json() as GraphData;
    const validTypes = ['composes_with', 'spawned_by'];
    for (const edge of data.edges) {
      assert.ok(validTypes.includes(edge.type), `Edge type "${edge.type}" must be one of: ${validTypes.join(', ')}`);
    }
  }));

  results.push(await runTest('GET /api/graph clusters have id, label, color, nodeCount fields', async () => {
    const res = await fetch(`${BASE}/api/graph`);
    const data = await res.json() as GraphData;
    assert.ok(data.clusters.length > 0, `Expected clusters.length > 0, got ${data.clusters.length}`);
    for (const cluster of data.clusters) {
      assert.ok('id' in cluster, 'Cluster missing field: id');
      assert.ok('label' in cluster, 'Cluster missing field: label');
      assert.ok('color' in cluster, 'Cluster missing field: color');
      assert.ok('nodeCount' in cluster, 'Cluster missing field: nodeCount');
      assert.ok(typeof cluster.id === 'string', 'Cluster id must be a string');
      assert.ok(typeof cluster.label === 'string', 'Cluster label must be a string');
      assert.ok(typeof cluster.color === 'string', 'Cluster color must be a string');
      assert.ok(typeof cluster.nodeCount === 'number', 'Cluster nodeCount must be a number');
      assert.ok(cluster.nodeCount > 0, `Cluster nodeCount must be > 0, got ${cluster.nodeCount}`);
    }
  }));

  results.push(await runTest('GET /api/graph cluster node counts sum to total node count', async () => {
    const res = await fetch(`${BASE}/api/graph`);
    const data = await res.json() as GraphData;
    const clusterTotal = data.clusters.reduce((sum, c) => sum + c.nodeCount, 0);
    assert.equal(clusterTotal, data.nodes.length,
      `Sum of cluster nodeCounts (${clusterTotal}) must equal nodes.length (${data.nodes.length})`
    );
  }));

  results.push(await runTest('GET /api/graph cluster ids correspond to node clusters', async () => {
    const res = await fetch(`${BASE}/api/graph`);
    const data = await res.json() as GraphData;
    const clusterIds = new Set(data.clusters.map(c => c.id));
    for (const node of data.nodes) {
      assert.ok(clusterIds.has(node.cluster),
        `Node cluster "${node.cluster}" has no matching cluster definition`
      );
    }
  }));

  results.push(await runTest('GET /api/graph cluster color is a hex color string', async () => {
    const res = await fetch(`${BASE}/api/graph`);
    const data = await res.json() as GraphData;
    const hexColorRegex = /^#[0-9a-fA-F]{3,8}$/;
    for (const cluster of data.clusters) {
      assert.ok(hexColorRegex.test(cluster.color),
        `Cluster color "${cluster.color}" is not a valid hex color`
      );
    }
  }));

  results.push(await runTest('GET /api/graph edges reference existing node ids', async () => {
    const res = await fetch(`${BASE}/api/graph`);
    const data = await res.json() as GraphData;
    const nodeIds = new Set(data.nodes.map(n => n.id));
    for (const edge of data.edges) {
      assert.ok(nodeIds.has(edge.source), `Edge source "${edge.source}" not found in nodes`);
      assert.ok(nodeIds.has(edge.target), `Edge target "${edge.target}" not found in nodes`);
    }
  }));

  // ------------------------------------------------------------------ GET /api/graph with filters
  results.push(await runTest('GET /api/graph?type=standalone filters to that type', async () => {
    const res = await fetch(`${BASE}/api/graph?type=standalone`);
    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
    const data = await res.json() as GraphData;
    assert.ok(Array.isArray(data.nodes), 'nodes must be an array');
    assert.ok(Array.isArray(data.edges), 'edges must be an array');
    assert.ok(Array.isArray(data.clusters), 'clusters must be an array');
    // Verify all returned nodes have the correct type
    for (const node of data.nodes) {
      const skillType = (node.skill as { type?: string }).type;
      assert.equal(skillType, 'standalone', `Expected type=standalone, got ${skillType}`);
    }
  }));

  results.push(await runTest('GET /api/graph?source_id= filter with valid id returns subset or all', async () => {
    // Get a real source_id from sources list
    const sourcesRes = await fetch(`${BASE}/api/sources`);
    const sourcesData = await sourcesRes.json() as { sources: { id: string }[] };
    assert.ok(sourcesData.sources.length > 0, 'Need at least one source for filter test');

    const sourceId = sourcesData.sources[0].id;
    const res = await fetch(`${BASE}/api/graph?source_id=${encodeURIComponent(sourceId)}`);
    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
    const data = await res.json() as GraphData;
    assert.ok(Array.isArray(data.nodes));
    assert.ok(Array.isArray(data.edges));
    assert.ok(Array.isArray(data.clusters));

    // All nodes must belong to the requested source
    for (const node of data.nodes) {
      const skillSourceId = (node.skill as { source_id?: string }).source_id;
      assert.equal(skillSourceId, sourceId,
        `Node source_id "${skillSourceId}" doesn't match filter "${sourceId}"`
      );
    }
  }));

  const passed = results.filter(r => r.status === 'pass').length;
  const failed = results.filter(r => r.status === 'fail').length;
  console.log(`[api-graph] ${passed} passed, ${failed} failed\n`);

  return results;
}
