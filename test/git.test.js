import { strict as assert } from 'node:assert';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, test } from 'node:test';
import { deleteBranch, GitError, loadRepositoryState, runGit } from '../src/git.js';

const tempRepos = [];

afterEach(async () => {
  await Promise.all(tempRepos.splice(0).map((repo) => rm(repo, { recursive: true, force: true })));
});

test('loadRepositoryState reads branch rows and merged branch names', async () => {
  const repo = await createRepo();
  await commitFile(repo, 'README.md', '# Branch Sweeper\n', 'initial commit');
  await runGit(repo, ['checkout', '-b', 'feature/done']);
  await commitFile(repo, 'done.txt', 'done\n', 'add done branch');
  await runGit(repo, ['checkout', 'main']);
  await runGit(repo, ['merge', '--no-ff', 'feature/done', '-m', 'merge done branch']);

  const state = await loadRepositoryState(repo, 'main');
  const done = state.branches.find((branch) => branch.name === 'feature/done');
  const main = state.branches.find((branch) => branch.name === 'main');

  assert.ok(done);
  assert.ok(main);
  assert.equal(main.current, true);
  assert.equal(state.mergedBranches.has('feature/done'), true);
  assert.equal(done.upstream, null);
  assert.equal(typeof done.sha, 'string');
});

test('deleteBranch refuses unmerged branches unless force mode is used', async () => {
  const repo = await createRepo();
  await commitFile(repo, 'README.md', '# Branch Sweeper\n', 'initial commit');
  await runGit(repo, ['checkout', '-b', 'feature/work']);
  await commitFile(repo, 'work.txt', 'work\n', 'add work branch');
  await runGit(repo, ['checkout', 'main']);

  await assert.rejects(
    deleteBranch(repo, 'feature/work', 'normal'),
    (error) => error instanceof GitError && error.command.includes('branch -d -- feature/work')
  );

  await deleteBranch(repo, 'feature/work', 'force');
  const branches = await runGit(repo, ['branch', '--format=%(refname:short)']);

  assert.equal(branches.includes('feature/work'), false);
});

test('runGit wraps failed git commands with command context', async () => {
  const repo = await createRepo();

  await assert.rejects(
    runGit(repo, ['not-a-real-subcommand']),
    (error) =>
      error instanceof GitError &&
      error.command.endsWith('git -C ' + repo + ' not-a-real-subcommand') &&
      error.message.length > 0
  );
});

async function createRepo() {
  const repo = await mkdtemp(path.join(tmpdir(), 'branch-sweeper-'));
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
