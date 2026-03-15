/**
 * Integration tests for /api/skills endpoints.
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

export async function runSkillsTests(): Promise<TestResult[]> {
  console.log('\n[api-skills] Running skills endpoint tests...');
  const results: TestResult[] = [];

  // ------------------------------------------------------------------ GET /api/skills
  results.push(await runTest('GET /api/skills returns 200', async () => {
    const res = await fetch(`${BASE}/api/skills`);
    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
  }));

  results.push(await runTest('GET /api/skills response has skills array and total', async () => {
    const res = await fetch(`${BASE}/api/skills`);
    const body = await res.json() as unknown;
    assert.ok(typeof body === 'object' && body !== null, 'Response must be an object');
    const data = body as Record<string, unknown>;
    assert.ok(Array.isArray(data.skills), 'skills must be an array');
    assert.ok(typeof data.total === 'number', 'total must be a number');
  }));

  results.push(await runTest('GET /api/skills total matches skills array length', async () => {
    const res = await fetch(`${BASE}/api/skills`);
    const data = await res.json() as { skills: unknown[]; total: number };
    assert.equal(data.total, data.skills.length, 'total must equal skills.length');
  }));

  results.push(await runTest('GET /api/skills total > 0 (skills are indexed)', async () => {
    const res = await fetch(`${BASE}/api/skills`);
    const data = await res.json() as { skills: unknown[]; total: number };
    assert.ok(data.total > 0, `Expected total > 0, got ${data.total}`);
  }));

  results.push(await runTest('GET /api/skills each skill has required fields', async () => {
    const res = await fetch(`${BASE}/api/skills`);
    const data = await res.json() as { skills: Record<string, unknown>[] };
    assert.ok(data.skills.length > 0, 'Need at least one skill to validate fields');
    const skill = data.skills[0];
    const required = ['id', 'name', 'type', 'category', 'source_id', 'source_path', 'content_hash'];
    for (const field of required) {
      assert.ok(field in skill, `Skill missing required field: ${field}`);
    }
  }));

  results.push(await runTest('GET /api/skills each skill has array fields', async () => {
    const res = await fetch(`${BASE}/api/skills`);
    const data = await res.json() as { skills: Record<string, unknown>[] };
    assert.ok(data.skills.length > 0, 'Need at least one skill');
    const skill = data.skills[0];
    const arrayFields = ['composes_with', 'spawned_by', 'owns_directories', 'owns_patterns', 'shared_read', 'allowed_tools', 'sync_targets'];
    for (const field of arrayFields) {
      assert.ok(Array.isArray(skill[field]), `Expected ${field} to be an array`);
    }
  }));

  results.push(await runTest('GET /api/skills?type= filter works (valid type)', async () => {
    const res = await fetch(`${BASE}/api/skills?type=standalone`);
    assert.equal(res.status, 200);
    const data = await res.json() as { skills: { type: string }[]; total: number };
    assert.ok(Array.isArray(data.skills));
    for (const skill of data.skills) {
      assert.equal(skill.type, 'standalone', `Expected type=standalone, got ${skill.type}`);
    }
  }));

  results.push(await runTest('GET /api/skills?search= filter returns results', async () => {
    // First get a skill name to search for
    const allRes = await fetch(`${BASE}/api/skills`);
    const allData = await allRes.json() as { skills: { name: string }[] };
    if (allData.skills.length === 0) {
      throw new Error('No skills to test search against');
    }
    const firstName = allData.skills[0].name.slice(0, 3);
    const searchRes = await fetch(`${BASE}/api/skills?search=${encodeURIComponent(firstName)}`);
    assert.equal(searchRes.status, 200);
    const searchData = await searchRes.json() as { skills: unknown[]; total: number };
    assert.ok(Array.isArray(searchData.skills));
    assert.equal(searchData.total, searchData.skills.length);
  }));

  results.push(await runTest('GET /api/skills?search=UNLIKELY_QUERY_XYZ99 returns empty', async () => {
    const res = await fetch(`${BASE}/api/skills?search=UNLIKELY_QUERY_XYZ99`);
    assert.equal(res.status, 200);
    const data = await res.json() as { skills: unknown[]; total: number };
    assert.equal(data.total, 0);
    assert.equal(data.skills.length, 0);
  }));

  // ------------------------------------------------------------------ GET /api/skills/:id
  results.push(await runTest('GET /api/skills/:id returns 200 for valid id', async () => {
    const allRes = await fetch(`${BASE}/api/skills`);
    const allData = await allRes.json() as { skills: { id: string }[] };
    assert.ok(allData.skills.length > 0, 'Need at least one skill');
    const id = allData.skills[0].id;

    const res = await fetch(`${BASE}/api/skills/${id}`);
    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
  }));

  results.push(await runTest('GET /api/skills/:id returns skill object', async () => {
    const allRes = await fetch(`${BASE}/api/skills`);
    const allData = await allRes.json() as { skills: { id: string; name: string }[] };
    assert.ok(allData.skills.length > 0);
    const firstSkill = allData.skills[0];

    const res = await fetch(`${BASE}/api/skills/${firstSkill.id}`);
    const data = await res.json() as { skill: Record<string, unknown> };
    assert.ok(typeof data.skill === 'object' && data.skill !== null, 'Expected skill object');
    assert.equal(data.skill.id, firstSkill.id, 'Returned skill id must match requested id');
    assert.equal(data.skill.name, firstSkill.name, 'Returned skill name must match');
  }));

  results.push(await runTest('GET /api/skills/:id returns 404 for unknown id', async () => {
    const res = await fetch(`${BASE}/api/skills/nonexistent-id-00000000`);
    assert.equal(res.status, 404, `Expected 404, got ${res.status}`);
    const body = await res.json() as { error: string };
    assert.ok(typeof body.error === 'string', 'Error response must have error field');
  }));

  // ------------------------------------------------------------------ POST /api/skills/rescan
  results.push(await runTest('POST /api/skills/rescan returns 200', async () => {
    const res = await fetch(`${BASE}/api/skills/rescan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
  }));

  results.push(await runTest('POST /api/skills/rescan returns scan stats object', async () => {
    const res = await fetch(`${BASE}/api/skills/rescan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const data = await res.json() as Record<string, unknown>;
    assert.ok(typeof data === 'object' && data !== null, 'Must return an object');
    // Stats should have numeric properties
    const statFields = ['scanned', 'added', 'updated', 'removed'];
    for (const field of statFields) {
      assert.ok(field in data, `Scan stats missing field: ${field}`);
      assert.ok(typeof data[field] === 'number', `${field} must be a number`);
    }
  }));

  results.push(await runTest('POST /api/skills/rescan with invalid source_id returns 404', async () => {
    const res = await fetch(`${BASE}/api/skills/rescan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source_id: 'nonexistent-source-id-00000' }),
    });
    assert.equal(res.status, 404, `Expected 404 for bad source_id, got ${res.status}`);
  }));

  results.push(await runTest('POST /api/skills/rescan with valid source_id returns stats', async () => {
    // Get a real source_id first
    const sourcesRes = await fetch(`${BASE}/api/sources`);
    const sourcesData = await sourcesRes.json() as { sources: { id: string }[] };
    assert.ok(sourcesData.sources.length > 0, 'Need at least one source');
    const sourceId = sourcesData.sources[0].id;

    const res = await fetch(`${BASE}/api/skills/rescan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source_id: sourceId }),
    });
    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
    const data = await res.json() as Record<string, unknown>;
    assert.ok('scanned' in data, 'Response must have scanned field');
  }));

  const passed = results.filter(r => r.status === 'pass').length;
  const failed = results.filter(r => r.status === 'fail').length;
  console.log(`[api-skills] ${passed} passed, ${failed} failed\n`);

  return results;
}
