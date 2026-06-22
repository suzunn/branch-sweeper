import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createBranchPlan, matchesProtected } from '../src/planner.js';

const now = new Date('2026-06-22T10:00:00Z');

test('createBranchPlan marks stale merged branches ready', () => {
  const plan = planFor([
    branch('feature/done', { date: '2026-01-01T00:00:00Z' })
  ], ['feature/done']);

  assert.equal(plan.summary.ready, 1);
  assert.equal(plan.branches[0].status, 'ready');
  assert.deepEqual(plan.branches[0].command, ['git', 'branch', '-d', '--', 'feature/done']);
});

test('createBranchPlan keeps current and protected branches', () => {
  const plan = planFor([
    branch('main', { current: true }),
    branch('release/next', { date: '2025-01-01T00:00:00Z' })
  ], ['main', 'release/next'], { protectedPatterns: ['main', 'release/*'] });

  assert.equal(plan.summary.keep, 2);
  assert.equal(plan.branches.find((item) => item.name === 'main').reasons[0], 'current branch');
  assert.equal(plan.branches.find((item) => item.name === 'release/next').reasons[0], 'protected branch');
});

test('createBranchPlan reviews gone upstream branches by default', () => {
  const plan = planFor([
    branch('feature/gone', {
      upstream: 'origin/feature/gone',
      track: { raw: '[gone]', upstreamGone: true, ahead: 0, behind: 0 },
      date: '2025-01-01T00:00:00Z'
    })
  ], []);

  assert.equal(plan.summary.review, 1);
  assert.match(plan.branches[0].reasons[0], /upstream branch is gone/);
});

test('createBranchPlan can force stale gone upstream branches', () => {
  const plan = planFor([
    branch('feature/gone', {
      upstream: 'origin/feature/gone',
      track: { raw: '[gone]', upstreamGone: true, ahead: 0, behind: 0 },
      date: '2025-01-01T00:00:00Z'
    })
  ], [], { forceGone: true });

  assert.equal(plan.summary.ready, 1);
  assert.equal(plan.branches[0].deleteMode, 'force');
});

test('createBranchPlan keeps recent branches even when merged', () => {
  const plan = planFor([
    branch('feature/recent', { date: '2026-06-20T00:00:00Z' })
  ], ['feature/recent']);

  assert.equal(plan.summary.keep, 1);
  assert.match(plan.branches[0].reasons[0], /below the 30 day threshold/);
});

test('createBranchPlan reviews branches with local commits ahead', () => {
  const plan = planFor([
    branch('feature/ahead', {
      upstream: 'origin/feature/ahead',
      track: { raw: '[ahead 2]', upstreamGone: false, ahead: 2, behind: 0 },
      date: '2025-01-01T00:00:00Z'
    })
  ], []);

  assert.equal(plan.summary.review, 1);
  assert.match(plan.branches[0].reasons[0], /ahead of upstream/);
});

test('matchesProtected supports simple glob patterns', () => {
  assert.equal(matchesProtected('release/2026-06', ['release/*']), true);
  assert.equal(matchesProtected('feature/release', ['release/*']), false);
});

function planFor(branches, mergedNames, overrides = {}) {
  return createBranchPlan({
    branches,
    mergedBranches: new Set(mergedNames),
    repo: 'C:/repo',
    base: 'main',
    staleDays: 30,
    protectedPatterns: ['main', 'master'],
    now,
    apply: false,
    forceGone: false,
    ...overrides
  });
}

function branch(name, overrides = {}) {
  return {
    name,
    upstream: overrides.upstream ?? null,
    track: overrides.track ?? { raw: '', upstreamGone: false, ahead: 0, behind: 0 },
    committedAt: new Date(overrides.date ?? '2025-01-01T00:00:00Z'),
    sha: 'abc123',
    current: overrides.current ?? false
  };
}
