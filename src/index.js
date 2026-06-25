import { deleteBranch, loadRepositoryState } from './git.js';
import { attachApplyResults, createBranchPlan } from './planner.js';

export { createBranchPlan, classifyBranch, matchesProtected } from './planner.js';
export { parseBranchRows, parseMergedBranchNames, parseTrack } from './parser.js';

/**
 * Load repository branch state and convert it into a conservative cleanup plan.
 */
export async function buildPlan(options) {
  const state = await loadRepositoryState(options.repo, options.base);

  return createBranchPlan({
    branches: state.branches,
    mergedBranches: state.mergedBranches,
    repo: options.repo,
    base: options.base,
    staleDays: options.staleDays,
    protectedPatterns: options.protectedPatterns,
    now: options.now,
    apply: options.apply,
    forceGone: options.forceGone
  });
}

/**
 * Delete every branch marked ready in a plan and attach per-branch results.
 */
export async function applyDeletionPlan(plan, options) {
  const results = [];

  for (const branch of plan.branches) {
    if (branch.status !== 'ready') {
      continue;
    }

    try {
      await deleteBranch(options.repo, branch.name, branch.deleteMode);
      results.push({ name: branch.name, deleted: true });
    } catch (error) {
      results.push({
        name: branch.name,
        deleted: false,
        error: error.message
      });
    }
  }

  return attachApplyResults(plan, results);
}
