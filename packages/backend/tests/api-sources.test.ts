/**
 * Integration tests for /api/sources endpoints.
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

// Unique path to avoid conflicts across test runs
const TEST_SOURCE_PATH = `/tmp/skillsmadness-test-source-${Date.now()}`;

export async function runSourcesTests(): Promise<TestResult[]> {
  console.log('\n[api-sources] Running sources endpoint tests...');
  const results: TestResult[] = [];
  let createdSourceId: string | null = null;

  // ------------------------------------------------------------------ GET /api/sources
  results.push(await runTest('GET /api/sources returns 200', async () => {
    const res = await fetch(`${BASE}/api/sources`);
    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
  }));

  results.push(await runTest('GET /api/sources response has sources array', async () => {
    const res = await fetch(`${BASE}/api/sources`);
    const body = await res.json() as unknown;
    assert.ok(typeof body === 'object' && body !== null, 'Response must be an object');
    const data = body as Record<string, unknown>;
    assert.ok(Array.isArray(data.sources), 'sources must be an array');
  }));

  results.push(await runTest('GET /api/sources returns at least 2 sources (defaults)', async () => {
    const res = await fetch(`${BASE}/api/sources`);
    const data = await res.json() as { sources: unknown[] };
    assert.ok(data.sources.length >= 2, `Expected >= 2 sources, got ${data.sources.length}`);
  }));

  results.push(await runTest('GET /api/sources each source has required fields', async () => {
    const res = await fetch(`${BASE}/api/sources`);
    const data = await res.json() as { sources: Record<string, unknown>[] };
    assert.ok(data.sources.length > 0, 'Need at least one source');
    const source = data.sources[0];
    const required = ['id', 'name', 'path', 'type', 'tool', 'enabled', 'skill_count'];
    for (const field of required) {
      assert.ok(field in source, `Source missing required field: ${field}`);
    }
  }));

  results.push(await runTest('GET /api/sources enabled field is boolean', async () => {
    const res = await fetch(`${BASE}/api/sources`);
    const data = await res.json() as { sources: Record<string, unknown>[] };
    assert.ok(data.sources.length > 0);
    for (const source of data.sources) {
      assert.ok(typeof source.enabled === 'boolean', `enabled must be boolean, got ${typeof source.enabled}`);
    }
  }));

  results.push(await runTest('GET /api/sources skill_count is a non-negative number', async () => {
    const res = await fetch(`${BASE}/api/sources`);
    const data = await res.json() as { sources: { skill_count: number }[] };
    for (const source of data.sources) {
      assert.ok(typeof source.skill_count === 'number', 'skill_count must be a number');
      assert.ok(source.skill_count >= 0, `skill_count must be >= 0, got ${source.skill_count}`);
    }
  }));

  results.push(await runTest('GET /api/sources default source tools are claude or cursor', async () => {
    const res = await fetch(`${BASE}/api/sources`);
    const data = await res.json() as { sources: { tool: string }[] };
    const validTools = ['claude', 'cursor'];
    for (const source of data.sources) {
      assert.ok(validTools.includes(source.tool), `tool must be one of ${validTools.join('|')}, got ${source.tool}`);
    }
  }));

  // ------------------------------------------------------------------ POST /api/sources
  results.push(await runTest('POST /api/sources with missing fields returns 400', async () => {
    const res = await fetch(`${BASE}/api/sources`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test Only Name' }),
    });
    assert.equal(res.status, 400, `Expected 400, got ${res.status}`);
    const body = await res.json() as { error: string };
    assert.ok(typeof body.error === 'string', 'Error response must have error string');
  }));

  results.push(await runTest('POST /api/sources with valid data creates source', async () => {
    const res = await fetch(`${BASE}/api/sources`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'QA Test Source',
        path: TEST_SOURCE_PATH,
        type: 'repo',
        tool: 'claude',
        enabled: true,
      }),
    });
    assert.equal(res.status, 201, `Expected 201, got ${res.status}`);
    const data = await res.json() as { source: Record<string, unknown> };
    assert.ok(typeof data.source === 'object' && data.source !== null, 'Must return source object');
    assert.ok(typeof data.source.id === 'string', 'Created source must have an id');
    assert.equal(data.source.name, 'QA Test Source');
    assert.equal(data.source.tool, 'claude');
    assert.equal(data.source.enabled, true);
    createdSourceId = data.source.id as string;
  }));

  results.push(await runTest('POST /api/sources with duplicate path returns 409', async () => {
    // Attempt to create another source at the same path
    const res = await fetch(`${BASE}/api/sources`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Duplicate Source',
        path: TEST_SOURCE_PATH,
        type: 'repo',
        tool: 'claude',
      }),
    });
    assert.equal(res.status, 409, `Expected 409, got ${res.status}`);
  }));

  // ------------------------------------------------------------------ PATCH /api/sources/:id
  results.push(await runTest('PATCH /api/sources/:id updates name', async () => {
    if (!createdSourceId) throw new Error('No created source id available — POST test may have failed');
    const res = await fetch(`${BASE}/api/sources/${createdSourceId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'QA Test Source Updated' }),
    });
    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
    const data = await res.json() as { source: { name: string } };
    assert.equal(data.source.name, 'QA Test Source Updated');
  }));

  results.push(await runTest('PATCH /api/sources/:id updates enabled field', async () => {
    if (!createdSourceId) throw new Error('No created source id available');
    const res = await fetch(`${BASE}/api/sources/${createdSourceId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: false }),
    });
    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
    const data = await res.json() as { source: { enabled: boolean } };
    assert.equal(data.source.enabled, false, 'enabled should be false after patch');
  }));

  results.push(await runTest('PATCH /api/sources/:id with no-op body still returns source', async () => {
    if (!createdSourceId) throw new Error('No created source id available');
    const res = await fetch(`${BASE}/api/sources/${createdSourceId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 200, `Expected 200 for no-op patch, got ${res.status}`);
    const data = await res.json() as { source: Record<string, unknown> };
    assert.ok(typeof data.source === 'object', 'Must return source object');
  }));

  results.push(await runTest('PATCH /api/sources/:id with unknown id returns 404', async () => {
    const res = await fetch(`${BASE}/api/sources/nonexistent-source-000`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Ghost' }),
    });
    assert.equal(res.status, 404, `Expected 404, got ${res.status}`);
  }));

  // ------------------------------------------------------------------ DELETE /api/sources/:id
  results.push(await runTest('DELETE /api/sources/:id with unknown id returns 404', async () => {
    const res = await fetch(`${BASE}/api/sources/nonexistent-source-000`, {
      method: 'DELETE',
    });
    assert.equal(res.status, 404, `Expected 404, got ${res.status}`);
  }));

  results.push(await runTest('DELETE /api/sources/:id deletes the created source', async () => {
    if (!createdSourceId) throw new Error('No created source id available — POST test may have failed');
    const res = await fetch(`${BASE}/api/sources/${createdSourceId}`, {
      method: 'DELETE',
    });
    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
    const data = await res.json() as { success: boolean };
    assert.equal(data.success, true, 'success must be true');
  }));

  results.push(await runTest('DELETE /api/sources/:id source is gone from list after delete', async () => {
    if (!createdSourceId) throw new Error('No created source id available');
    const res = await fetch(`${BASE}/api/sources`);
    const data = await res.json() as { sources: { id: string }[] };
    const stillExists = data.sources.some(s => s.id === createdSourceId);
    assert.equal(stillExists, false, 'Deleted source should not appear in sources list');
  }));

  const passed = results.filter(r => r.status === 'pass').length;
  const failed = results.filter(r => r.status === 'fail').length;
  console.log(`[api-sources] ${passed} passed, ${failed} failed\n`);

  return results;
}
