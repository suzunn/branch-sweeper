import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { parseBranchRows, parseMergedBranchNames, parseTrack } from '../src/parser.js';

test('parseBranchRows reads git branch format output', () => {
  const rows = parseBranchRows([
    ['feature/done', 'origin/feature/done', '[ahead 1, behind 2]', '2024-01-02T03:04:05Z', 'abc123', ''].join('\0'),
    ['main', 'origin/main', '', '2026-06-20T00:00:00Z', 'def456', '*'].join('\0')
  ].join('\n'));

  assert.equal(rows.length, 2);
  assert.equal(rows[0].name, 'feature/done');
  assert.equal(rows[0].upstream, 'origin/feature/done');
  assert.equal(rows[0].track.ahead, 1);
  assert.equal(rows[0].track.behind, 2);
  assert.equal(rows[0].committedAt.toISOString(), '2024-01-02T03:04:05.000Z');
  assert.equal(rows[1].current, true);
});

test('parseTrack detects gone upstreams', () => {
  const track = parseTrack('[gone]');

  assert.equal(track.upstreamGone, true);
  assert.equal(track.ahead, 0);
  assert.equal(track.behind, 0);
});

test('parseMergedBranchNames normalizes current marker', () => {
  const merged = parseMergedBranchNames('  feature/done\n* main\n');

  assert.equal(merged.has('feature/done'), true);
  assert.equal(merged.has('main'), true);
});
