import { spawn } from 'node:child_process';
import { parseBranchRows, parseMergedBranchNames } from './parser.js';

const BRANCH_FORMAT = '%(refname:short)%00%(upstream:short)%00%(upstream:track)%00%(committerdate:iso-strict)%00%(objectname:short)%00%(HEAD)';

export class GitError extends Error {
  constructor(command, message) {
    super(message);
    this.name = 'GitError';
    this.command = command;
  }
}

/**
 * Read local branch metadata and merge status from a Git repository.
 */
export async function loadRepositoryState(repo, base) {
  const [branchOutput, mergedOutput] = await Promise.all([
    runGit(repo, ['branch', `--format=${BRANCH_FORMAT}`]),
    runGit(repo, ['branch', '--merged', base])
  ]);

  return {
    branches: parseBranchRows(branchOutput),
    mergedBranches: parseMergedBranchNames(mergedOutput)
  };
}

/**
 * Delete a local branch with the normal or force deletion mode selected by the plan.
 */
export async function deleteBranch(repo, branchName, mode) {
  const deleteFlag = mode === 'force' ? '-D' : '-d';
  return runGit(repo, ['branch', deleteFlag, '--', branchName]);
}

/**
 * Run a Git command in a repository and return stdout, preserving stderr in GitError.
 */
export function runGit(repo, args) {
  return new Promise((resolve, reject) => {
    const command = ['git', '-C', repo, ...args];
    const child = spawn(command[0], command.slice(1), {
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let stdout = '';
    let stderr = '';

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('error', (error) => {
      reject(new GitError(command.join(' '), error.message));
    });
    child.on('close', (code) => {
      if (code === 0) {
        resolve(stdout);
        return;
      }

      reject(new GitError(command.join(' '), (stderr || stdout).trim()));
    });
  });
}
