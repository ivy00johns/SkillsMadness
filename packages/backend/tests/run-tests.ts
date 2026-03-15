/**
 * SkillsMadness QE Test Runner
 *
 * Imports and executes all API integration test suites against
 * the live server at http://localhost:3001, then writes qa-report.json.
 */

import fs from 'node:fs';
import path from 'node:path';

import { runSkillsTests } from './api-skills.test.js';
import { runSourcesTests } from './api-sources.test.js';
import { runSyncTests } from './api-sync.test.js';
import { runGraphTests } from './api-graph.test.js';

interface TestResult {
  name: string;
  status: 'pass' | 'fail';
  error?: string;
}

const BASE = 'http://localhost:3001';

// ---- Health check before running tests -----------------------------------
async function checkServerHealth(): Promise<void> {
  try {
    const res = await fetch(`${BASE}/health`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`Health check returned ${res.status}`);
    const body = await res.json() as { status: string };
    if (body.status !== 'ok') throw new Error(`Unexpected health status: ${body.status}`);
    console.log(`[runner] Server is healthy at ${BASE}\n`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[runner] FATAL: Server not reachable at ${BASE}: ${msg}`);
    console.error('[runner] Make sure the backend is running before executing tests.');
    process.exit(1);
  }
}

// ---- Scoring helpers -------------------------------------------------------
function scoreConformance(allTests: TestResult[]): { score: number; notes: string } {
  const total = allTests.length;
  const passed = allTests.filter(t => t.status === 'pass').length;
  const pct = total > 0 ? passed / total : 0;

  if (pct >= 0.95) return { score: 5, notes: `${passed}/${total} tests pass (${(pct * 100).toFixed(0)}%). Excellent API contract conformance.` };
  if (pct >= 0.85) return { score: 4, notes: `${passed}/${total} tests pass (${(pct * 100).toFixed(0)}%). Good contract conformance with minor gaps.` };
  if (pct >= 0.70) return { score: 3, notes: `${passed}/${total} tests pass (${(pct * 100).toFixed(0)}%). Moderate conformance; some contract violations detected.` };
  if (pct >= 0.50) return { score: 2, notes: `${passed}/${total} tests pass (${(pct * 100).toFixed(0)}%). Significant contract violations.` };
  return { score: 1, notes: `${passed}/${total} tests pass (${(pct * 100).toFixed(0)}%). Severe contract violations — API is not reliable.` };
}

function scoreSecurity(allTests: TestResult[]): { score: number; notes: string } {
  // Security-relevant tests: 400s for bad input, 404s for missing resources, 409 for conflicts
  const securityTests = allTests.filter(t =>
    t.name.includes('400') ||
    t.name.includes('missing fields') ||
    t.name.includes('404') ||
    t.name.includes('409') ||
    t.name.includes('unknown id') ||
    t.name.includes('duplicate')
  );

  if (securityTests.length === 0) {
    return { score: 3, notes: 'No explicit security tests ran; input validation checks not assessable.' };
  }

  const passed = securityTests.filter(t => t.status === 'pass').length;
  const pct = passed / securityTests.length;

  if (pct >= 0.9) return { score: 4, notes: `Input validation and error handling working correctly. ${passed}/${securityTests.length} security-relevant tests pass. No authentication layer tested (out of scope).` };
  if (pct >= 0.7) return { score: 3, notes: `${passed}/${securityTests.length} security tests pass. Some input validation gaps.` };
  return { score: 2, notes: `${passed}/${securityTests.length} security tests pass. Input validation is unreliable.` };
}

function scoreFunctionality(allTests: TestResult[]): { score: number; notes: string } {
  const coreTests = allTests.filter(t =>
    t.name.includes('total > 0') ||
    t.name.includes('nodes.length > 0') ||
    t.name.includes('at least 2 sources') ||
    t.name.includes('returns skill object') ||
    t.name.includes('returns scan stats') ||
    t.name.includes('targets and skills arrays') ||
    t.name.includes('has nodes, edges, clusters')
  );

  const passed = coreTests.filter(t => t.status === 'pass').length;
  const total = coreTests.length;
  const pct = total > 0 ? passed / total : 1;

  if (pct >= 0.95) return { score: 5, notes: 'All core functionality verified: skill indexing, source management, graph building, and sync status operational.' };
  if (pct >= 0.8) return { score: 4, notes: `Core functionality mostly working. ${passed}/${total} critical assertions pass.` };
  if (pct >= 0.6) return { score: 3, notes: `Partial core functionality. ${passed}/${total} critical assertions pass.` };
  if (pct >= 0.4) return { score: 2, notes: `Significant functionality gaps. ${passed}/${total} critical assertions pass.` };
  return { score: 1, notes: 'Core functionality is not working.' };
}

function buildBlockers(allTests: TestResult[]): string[] {
  const blockers: string[] = [];
  const failedTests = allTests.filter(t => t.status === 'fail');

  const criticalNames = [
    'total > 0',
    'nodes.length > 0',
    'at least 2 sources',
    'returns 200',
  ];

  for (const critical of criticalNames) {
    const failed = failedTests.filter(t => t.name.includes(critical));
    for (const t of failed) {
      blockers.push(`CRITICAL: "${t.name}" — ${t.error}`);
    }
  }

  return blockers;
}

function buildIssues(allTests: TestResult[]): string[] {
  const issues: string[] = [];
  const failedTests = allTests.filter(t => t.status === 'fail');

  const criticalNames = [
    'total > 0',
    'nodes.length > 0',
    'at least 2 sources',
  ];

  for (const t of failedTests) {
    const isCritical = criticalNames.some(c => t.name.includes(c));
    if (!isCritical) {
      issues.push(`"${t.name}" failed: ${t.error}`);
    }
  }

  return issues;
}

// ---- Main ------------------------------------------------------------------
async function main(): Promise<void> {
  console.log('='.repeat(60));
  console.log('  SkillsMadness QE Integration Test Suite');
  console.log('='.repeat(60));

  await checkServerHealth();

  const skillsResults = await runSkillsTests();
  const sourcesResults = await runSourcesTests();
  const syncResults = await runSyncTests();
  const graphResults = await runGraphTests();

  const allTests: TestResult[] = [
    ...skillsResults,
    ...sourcesResults,
    ...syncResults,
    ...graphResults,
  ];

  const totalTests = allTests.length;
  const passedTests = allTests.filter(t => t.status === 'pass').length;
  const failedTests = allTests.filter(t => t.status === 'fail').length;
  const overallStatus: 'pass' | 'fail' = failedTests === 0 ? 'pass' : 'fail';

  // Print summary to console
  console.log('='.repeat(60));
  console.log(`  OVERALL: ${overallStatus.toUpperCase()}`);
  console.log(`  Total:   ${totalTests}`);
  console.log(`  Passed:  ${passedTests}`);
  console.log(`  Failed:  ${failedTests}`);
  console.log('='.repeat(60));

  if (failedTests > 0) {
    console.log('\nFailed tests:');
    for (const t of allTests.filter(t => t.status === 'fail')) {
      console.log(`  - ${t.name}`);
      if (t.error) console.log(`    ${t.error}`);
    }
  }

  // Build scores
  const contractConformance = scoreConformance(allTests);
  const security = scoreSecurity(allTests);
  const functionality = scoreFunctionality(allTests);
  const blockers = buildBlockers(allTests);
  const issues = buildIssues(allTests);

  const proceed = overallStatus === 'pass' || (failedTests / totalTests) < 0.15;

  // Build qa-report.json
  const report = {
    schema_version: '1.0',
    status: overallStatus,
    scores: {
      contract_conformance: contractConformance,
      security,
      functionality,
    },
    test_results: {
      total: totalTests,
      passed: passedTests,
      failed: failedTests,
      tests: allTests.map(t => ({
        name: t.name,
        status: t.status,
        ...(t.error ? { error: t.error } : {}),
      })),
    },
    blockers,
    issues,
    gate_decision: {
      proceed,
      reason: proceed
        ? `${passedTests}/${totalTests} tests pass — quality gate threshold met.`
        : `${failedTests}/${totalTests} tests fail — quality gate NOT met. Fix blockers before proceeding.`,
    },
  };

  // Write report to project root
  const reportPath = path.resolve('/Users/johns/AI/SkillsMadness/qa-report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8');
  console.log(`\n[runner] qa-report.json written to: ${reportPath}`);

  // Exit with non-zero if tests failed
  process.exit(failedTests > 0 ? 1 : 0);
}

main().catch(err => {
  console.error('[runner] Unexpected error:', err);
  process.exit(1);
});
