/**
 * Integration tests for /api/sync endpoints.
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

export async function runSyncTests(): Promise<TestResult[]> {
  console.log('\n[api-sync] Running sync endpoint tests...');
  const results: TestResult[] = [];

  // ------------------------------------------------------------------ GET /api/sync/status
  results.push(await runTest('GET /api/sync/status returns 200', async () => {
    const res = await fetch(`${BASE}/api/sync/status`);
    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
  }));

  results.push(await runTest('GET /api/sync/status response has targets and skills arrays', async () => {
    const res = await fetch(`${BASE}/api/sync/status`);
    const body = await res.json() as unknown;
    assert.ok(typeof body === 'object' && body !== null, 'Response must be an object');
    const data = body as Record<string, unknown>;
    assert.ok(Array.isArray(data.targets), 'targets must be an array');
    assert.ok(Array.isArray(data.skills), 'skills must be an array');
  }));

  results.push(await runTest('GET /api/sync/status targets have expected shape when non-empty', async () => {
    const res = await fetch(`${BASE}/api/sync/status`);
    const data = await res.json() as {
      targets: Record<string, unknown>[];
      skills: unknown[];
    };
    // If there are targets, validate their shape
    if (data.targets.length > 0) {
      const target = data.targets[0];
      const requiredFields = ['tool', 'dir', 'total', 'synced', 'stale', 'missing'];
      for (const field of requiredFields) {
        assert.ok(field in target, `Target missing field: ${field}`);
      }
      assert.ok(typeof target.total === 'number', 'total must be a number');
      assert.ok(typeof target.synced === 'number', 'synced must be a number');
      assert.ok(typeof target.stale === 'number', 'stale must be a number');
      assert.ok(typeof target.missing === 'number', 'missing must be a number');
    }
    // Always passes if no targets (empty state is valid)
  }));

  results.push(await runTest('GET /api/sync/status skills have expected shape when non-empty', async () => {
    const res = await fetch(`${BASE}/api/sync/status`);
    const data = await res.json() as {
      targets: unknown[];
      skills: Record<string, unknown>[];
    };
    if (data.skills.length > 0) {
      const skill = data.skills[0];
      assert.ok('skill_id' in skill, 'Skill entry must have skill_id');
      assert.ok('name' in skill, 'Skill entry must have name');
      assert.ok(Array.isArray(skill.targets), 'Skill entry targets must be an array');
    }
  }));

  results.push(await runTest('GET /api/sync/status target counts are internally consistent', async () => {
    const res = await fetch(`${BASE}/api/sync/status`);
    const data = await res.json() as {
      targets: { total: number; synced: number; stale: number; missing: number }[];
      skills: unknown[];
    };
    for (const target of data.targets) {
      const counted = target.synced + target.stale + target.missing;
      assert.equal(
        counted,
        target.total,
        `Target total ${target.total} != synced(${target.synced}) + stale(${target.stale}) + missing(${target.missing})`
      );
    }
  }));

  results.push(await runTest('GET /api/sync/status target tool field is valid value', async () => {
    const res = await fetch(`${BASE}/api/sync/status`);
    const data = await res.json() as { targets: { tool: string }[]; skills: unknown[] };
    const validTools = ['claude', 'cursor'];
    for (const target of data.targets) {
      assert.ok(validTools.includes(target.tool), `tool must be claude or cursor, got ${target.tool}`);
    }
  }));

  // ------------------------------------------------------------------ POST /api/sync/link — validation only (no filesystem mutation needed)
  results.push(await runTest('POST /api/sync/link with missing fields returns 400', async () => {
    const res = await fetch(`${BASE}/api/sync/link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skill_id: 'some-id' }), // missing target_dir
    });
    assert.equal(res.status, 400, `Expected 400, got ${res.status}`);
    const body = await res.json() as { error: string };
    assert.ok(typeof body.error === 'string');
  }));

  results.push(await runTest('POST /api/sync/link with non-existent skill_id returns 500', async () => {
    const res = await fetch(`${BASE}/api/sync/link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skill_id: 'nonexistent-skill-00000', target_dir: '/tmp/qa-test-link' }),
    });
    // Service throws "Skill not found" which maps to 500
    assert.equal(res.status, 500, `Expected 500 for non-existent skill, got ${res.status}`);
  }));

  // ------------------------------------------------------------------ POST /api/sync/unlink — validation only
  results.push(await runTest('POST /api/sync/unlink with missing fields returns 400', async () => {
    const res = await fetch(`${BASE}/api/sync/unlink`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skill_id: 'some-id' }), // missing target_dir
    });
    assert.equal(res.status, 400, `Expected 400, got ${res.status}`);
  }));

  // ------------------------------------------------------------------ POST /api/sync/bulk — validation
  results.push(await runTest('POST /api/sync/bulk with missing actions returns 400', async () => {
    const res = await fetch(`${BASE}/api/sync/bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 400, `Expected 400, got ${res.status}`);
  }));

  results.push(await runTest('POST /api/sync/bulk with empty actions array returns results array', async () => {
    const res = await fetch(`${BASE}/api/sync/bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actions: [] }),
    });
    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
    const data = await res.json() as { results: unknown[] };
    assert.ok(Array.isArray(data.results), 'results must be an array');
    assert.equal(data.results.length, 0, 'Empty actions => empty results');
  }));

  const passed = results.filter(r => r.status === 'pass').length;
  const failed = results.filter(r => r.status === 'fail').length;
  console.log(`[api-sync] ${passed} passed, ${failed} failed\n`);

  return results;
}
