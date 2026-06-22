import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createBranchPlan } from '../src/planner.js';
import { renderReport } from '../src/report.js';

test('renderReport writes a readable text plan', () => {
  const plan = createBranchPlan({
    branches: [{
      name: 'feature/done',
      upstream: null,
      track: { raw: '', upstreamGone: false, ahead: 0, behind: 0 },
      committedAt: new Date('2025-01-01T00:00:00Z'),
      sha: 'abc123',
      current: false
    }],
    mergedBranches: new Set(['feature/done']),
    repo: 'C:/repo',
    base: 'main',
    staleDays: 30,
    protectedPatterns: ['main'],
    now: new Date('2026-06-22T10:00:00Z')
  });

  const report = renderReport(plan);

  assert.match(report, /branch-sweeper/);
  assert.match(report, /Ready to delete/);
  assert.match(report, /git branch -d -- feature\/done/);
});

test('renderReport supports json output', () => {
  const report = renderReport({
    repo: 'C:/repo',
    base: 'main',
    staleDays: 30,
    apply: false,
    forceGone: false,
    protectedPatterns: ['main'],
    summary: { total: 0, ready: 0, review: 0, keep: 0, deleted: 0, failed: 0 },
    branches: []
  }, 'json');

  assert.equal(JSON.parse(report).repo, 'C:/repo');
});
