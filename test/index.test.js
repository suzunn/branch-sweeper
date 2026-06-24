import { strict as assert } from 'node:assert';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, test } from 'node:test';
import { applyDeletionPlan, buildPlan } from '../src/index.js';
import { runGit } from '../src/git.js';

const tempRepos = [];

afterEach(async () => {
  await Promise.all(tempRepos.splice(0).map((repo) => rm(repo, { recursive: true, force: true })));
});

test('applyDeletionPlan deletes only branches marked ready', async () => {
  const repo = await createRepo();
  await commitFile(repo, 'README.md', '# Branch Sweeper\n', 'initial commit');
  await runGit(repo, ['checkout', '-b', 'feature/done']);
  await commitFile(repo, 'done.txt', 'done\n', 'add done branch');
  await runGit(repo, ['checkout', 'main']);
  await runGit(repo, ['merge', '--no-ff', 'feature/done', '-m', 'merge done branch']);
  await runGit(repo, ['checkout', '-b', 'feature/review']);
  await commitFile(repo, 'review.txt', 'review\n', 'add review branch');
  await runGit(repo, ['checkout', 'main']);

  const plan = await buildPlan({
    repo,
    base: 'main',
    staleDays: 0,
    protectedPatterns: ['main'],
    now: new Date('2026-06-24T10:00:00Z'),
    apply: true,
    forceGone: false
  });
  const applied = await applyDeletionPlan(plan, { repo });
  const branches = await runGit(repo, ['branch', '--format=%(refname:short)']);

  assert.equal(applied.summary.deleted, 1);
  assert.equal(applied.summary.failed, 0);
  assert.equal(applied.branches.find((branch) => branch.name === 'feature/done').deleted, true);
  assert.equal(branches.includes('feature/done'), false);
  assert.equal(branches.includes('feature/review'), true);
});

test('applyDeletionPlan records git delete failures without aborting the plan', async () => {
  const repo = await createRepo();
  await commitFile(repo, 'README.md', '# Branch Sweeper\n', 'initial commit');
  await runGit(repo, ['checkout', '-b', 'feature/work']);
  await commitFile(repo, 'work.txt', 'work\n', 'add work branch');
  await runGit(repo, ['checkout', 'main']);

  const applied = await applyDeletionPlan({
    summary: { total: 1, ready: 1, review: 0, keep: 0, deleted: 0, failed: 0 },
    branches: [{
      name: 'feature/work',
      status: 'ready',
      deleteMode: 'normal',
      applied: false,
      deleted: false,
      error: null
    }]
  }, { repo });

  const branch = applied.branches[0];
  const branches = await runGit(repo, ['branch', '--format=%(refname:short)']);

  assert.equal(applied.summary.deleted, 0);
  assert.equal(applied.summary.failed, 1);
  assert.equal(branch.applied, true);
  assert.equal(branch.deleted, false);
  assert.match(branch.error, /not fully merged|not merged/i);
  assert.equal(branches.includes('feature/work'), true);
});

async function createRepo() {
  const repo = await mkdtemp(path.join(tmpdir(), 'branch-sweeper-index-'));
  tempRepos.push(repo);
  await runGit(repo, ['init', '-b', 'main']);
  await runGit(repo, ['config', 'user.email', 'branch-sweeper@example.com']);
  await runGit(repo, ['config', 'user.name', 'Branch Sweeper Tests']);
  return repo;
}

async function commitFile(repo, fileName, content, message) {
  await writeFile(path.join(repo, fileName), content);
  await runGit(repo, ['add', fileName]);
  await runGit(repo, ['commit', '-m', message]);
}
