const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Classify every branch and return a sorted cleanup plan with summary counts.
 */
export function createBranchPlan({
  branches,
  mergedBranches,
  repo,
  base,
  staleDays,
  protectedPatterns,
  now,
  apply = false,
  forceGone = false
}) {
  const context = {
    mergedBranches,
    staleDays,
    protectedPatterns,
    now,
    forceGone
  };

  const plannedBranches = branches
    .map((branch) => classifyBranch(branch, context))
    .sort(compareBranches);

  return {
    generatedAt: now.toISOString(),
    repo,
    base,
    staleDays,
    apply,
    forceGone,
    protectedPatterns,
    summary: summarize(plannedBranches),
    branches: plannedBranches
  };
}

/**
 * Merge deletion results back into an existing plan after --apply runs.
 */
export function attachApplyResults(plan, results) {
  const resultMap = new Map(results.map((result) => [result.name, result]));
  const branches = plan.branches.map((branch) => {
    const result = resultMap.get(branch.name);
    if (!result) {
      return branch;
    }

    return {
      ...branch,
      applied: true,
      deleted: result.deleted,
      error: result.error || null
    };
  });

  return {
    ...plan,
    summary: summarize(branches),
    branches
  };
}

/**
 * Classify one branch as keep, review, or ready based on age, merge, and safety signals.
 */
export function classifyBranch(branch, context) {
  const ageDays = calculateAgeDays(branch.committedAt, context.now);
  const merged = context.mergedBranches.has(branch.name);
  const protectedBranch = matchesProtected(branch.name, context.protectedPatterns);
  const upstreamGone = Boolean(branch.track.upstreamGone);
  const item = {
    name: branch.name,
    upstream: branch.upstream,
    sha: branch.sha,
    current: branch.current,
    merged,
    upstreamGone,
    ahead: branch.track.ahead,
    behind: branch.track.behind,
    ageDays,
    status: 'keep',
    action: 'none',
    deleteMode: null,
    command: null,
    reasons: [],
    applied: false,
    deleted: false,
    error: null
  };

  if (branch.current) {
    return keep(item, 'current branch');
  }

  if (protectedBranch) {
    return keep(item, 'protected branch');
  }

  if (ageDays === null) {
    return review(item, 'commit date could not be read');
  }

  if (ageDays < context.staleDays) {
    return keep(item, `last commit is ${ageDays} days old, below the ${context.staleDays} day threshold`);
  }

  if (branch.track.ahead > 0 && !merged && !(upstreamGone && context.forceGone)) {
    return review(item, `branch is ${branch.track.ahead} commit(s) ahead of upstream`);
  }

  if (merged) {
    return ready(item, 'merged into the selected base', 'normal');
  }

  if (upstreamGone && context.forceGone) {
    return ready(item, 'upstream branch is gone and --force-gone is enabled', 'force');
  }

  if (upstreamGone) {
    return review(item, 'upstream branch is gone but merge status is unknown');
  }

  if (!branch.upstream) {
    return review(item, 'branch has no upstream and is not merged into the selected base');
  }

  return review(item, 'stale branch is not merged into the selected base');
}

/**
 * Check a branch name against protected branch names and simple asterisk globs.
 */
export function matchesProtected(name, patterns) {
  return patterns.some((pattern) => matchSimpleGlob(name, pattern));
}

function keep(item, reason) {
  item.status = 'keep';
  item.reasons.push(reason);
  return item;
}

function review(item, reason) {
  item.status = 'review';
  item.reasons.push(reason);
  return item;
}

function ready(item, reason, deleteMode) {
  item.status = 'ready';
  item.action = 'delete';
  item.deleteMode = deleteMode;
  item.command = ['git', 'branch', deleteMode === 'force' ? '-D' : '-d', '--', item.name];
  item.reasons.push(reason);
  return item;
}

function calculateAgeDays(date, now) {
  if (!date) {
    return null;
  }

  return Math.max(0, Math.floor((now.getTime() - date.getTime()) / MS_PER_DAY));
}

function summarize(branches) {
  const summary = {
    total: branches.length,
    ready: 0,
    review: 0,
    keep: 0,
    deleted: 0,
    failed: 0
  };

  for (const branch of branches) {
    summary[branch.status] += 1;
    if (branch.applied && branch.deleted) {
      summary.deleted += 1;
    }
    if (branch.applied && !branch.deleted) {
      summary.failed += 1;
    }
  }

  return summary;
}

function compareBranches(left, right) {
  const statusOrder = { ready: 0, review: 1, keep: 2 };
  const statusDelta = statusOrder[left.status] - statusOrder[right.status];
  if (statusDelta !== 0) {
    return statusDelta;
  }

  return left.name.localeCompare(right.name);
}

function matchSimpleGlob(value, pattern) {
  if (!pattern.includes('*')) {
    return value === pattern;
  }

  const regex = new RegExp(`^${pattern.split('*').map(escapeRegex).join('.*')}$`);
  return regex.test(value);
}

function escapeRegex(value) {
  return value.replace(/[|\\{}()[\]^$+?.]/g, '\\$&');
}
