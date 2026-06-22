import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { resolve } from 'node:path';
import { parseArgs, UsageError } from '../src/options.js';

test('parseArgs returns conservative defaults', () => {
  const cwd = resolve('work/project');
  const options = parseArgs([], cwd);

  assert.equal(options.repo, cwd);
  assert.equal(options.base, 'HEAD');
  assert.equal(options.staleDays, 30);
  assert.equal(options.format, 'text');
  assert.equal(options.apply, false);
  assert.equal(options.forceGone, false);
  assert.ok(options.protectedPatterns.includes('main'));
});

test('parseArgs accepts cleanup options', () => {
  const cwd = resolve('work');
  const options = parseArgs([
    '--repo',
    'repo',
    '--base',
    'origin/main',
    '--stale-days',
    '45',
    '--protected',
    'release/*,stable',
    '--format',
    'json',
    '--apply',
    '--force-gone',
    '--now',
    '2026-06-22T10:00:00Z'
  ], cwd);

  assert.equal(options.repo, resolve(cwd, 'repo'));
  assert.equal(options.base, 'origin/main');
  assert.equal(options.staleDays, 45);
  assert.equal(options.format, 'json');
  assert.equal(options.apply, true);
  assert.equal(options.forceGone, true);
  assert.ok(options.protectedPatterns.includes('release/*'));
  assert.equal(options.now.toISOString(), '2026-06-22T10:00:00.000Z');
});

test('parseArgs rejects invalid options', () => {
  assert.throws(() => parseArgs(['--stale-days', 'old']), UsageError);
  assert.throws(() => parseArgs(['--format', 'yaml']), UsageError);
  assert.throws(() => parseArgs(['--repo']), UsageError);
  assert.throws(() => parseArgs(['--unknown']), UsageError);
});
