#!/usr/bin/env node
import { applyDeletionPlan, buildPlan } from './index.js';
import { parseArgs, usage, UsageError, VERSION } from './options.js';
import { renderReport } from './report.js';

async function main(argv) {
  let options;

  try {
    options = parseArgs(argv);
  } catch (error) {
    if (error instanceof UsageError) {
      process.stderr.write(`${error.message}\n\n${usage()}\n`);
      process.exitCode = 2;
      return;
    }
    throw error;
  }

  if (options.help) {
    process.stdout.write(`${usage()}\n`);
    return;
  }

  if (options.version) {
    process.stdout.write(`${VERSION}\n`);
    return;
  }

  try {
    const plan = await buildPlan(options);
    const finalPlan = options.apply ? await applyDeletionPlan(plan, options) : plan;
    process.stdout.write(`${renderReport(finalPlan, options.format)}\n`);
    process.exitCode = finalPlan.summary.failed > 0 ? 1 : 0;
  } catch (error) {
    const commandText = error.command ? `\nCommand: ${error.command}` : '';
    process.stderr.write(`${error.name}: ${error.message}${commandText}\n`);
    process.exitCode = 1;
  }
}

main(process.argv.slice(2));
