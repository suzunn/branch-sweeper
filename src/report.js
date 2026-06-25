/**
 * Render a cleanup plan in the requested output format.
 */
export function renderReport(plan, format = 'text') {
  if (format === 'json') {
    return JSON.stringify(plan, null, 2);
  }

  return renderText(plan);
}

/**
 * Render a cleanup plan as a readable terminal report.
 */
export function renderText(plan) {
  const lines = [
    'branch-sweeper',
    `Repository: ${plan.repo}`,
    `Base: ${plan.base}`,
    `Stale threshold: ${plan.staleDays} days`,
    `Summary: ${plan.summary.ready} ready, ${plan.summary.review} review, ${plan.summary.keep} keep`
  ];

  if (plan.apply) {
    lines.push(`Apply result: ${plan.summary.deleted} deleted, ${plan.summary.failed} failed`);
  } else {
    lines.push('Mode: dry-run');
  }

  appendSection(lines, 'Ready to delete', plan.branches.filter((branch) => branch.status === 'ready'));
  appendSection(lines, 'Needs review', plan.branches.filter((branch) => branch.status === 'review'));
  appendSection(lines, 'Kept', plan.branches.filter((branch) => branch.status === 'keep'));

  return lines.join('\n');
}

function appendSection(lines, title, branches) {
  if (branches.length === 0) {
    return;
  }

  lines.push('', `${title}:`);

  for (const branch of branches) {
    const age = branch.ageDays === null ? 'unknown age' : `${branch.ageDays}d`;
    const status = branch.deleted ? 'deleted' : branch.error ? 'failed' : branch.status;
    lines.push(`  ${branch.name} (${age}, ${status})`);
    for (const reason of branch.reasons) {
      lines.push(`    - ${reason}`);
    }
    if (branch.command) {
      lines.push(`    command: ${formatCommand(branch.command)}`);
    }
    if (branch.error) {
      lines.push(`    error: ${branch.error}`);
    }
  }
}

function formatCommand(command) {
  return command.map(quoteIfNeeded).join(' ');
}

function quoteIfNeeded(value) {
  if (/^[A-Za-z0-9_./:-]+$/.test(value)) {
    return value;
  }

  return `'${value.replace(/'/g, "'\\''")}'`;
}
