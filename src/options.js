import { resolve } from 'node:path';

export const VERSION = '0.1.0';

export const DEFAULT_PROTECTED = [
  'main',
  'master',
  'trunk',
  'develop',
  'dev',
  'release',
  'production'
];

export class UsageError extends Error {
  constructor(message) {
    super(message);
    this.name = 'UsageError';
  }
}

/**
 * Convert CLI tokens into normalized branch-sweeper options.
 */
export function parseArgs(argv, cwd = process.cwd()) {
  const options = {
    repo: cwd,
    base: 'HEAD',
    staleDays: 30,
    protectedPatterns: [...DEFAULT_PROTECTED],
    format: 'text',
    apply: false,
    forceGone: false,
    help: false,
    version: false,
    now: new Date()
  };

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];

    switch (token) {
      case '--help':
      case '-h':
        options.help = true;
        break;
      case '--version':
      case '-v':
        options.version = true;
        break;
      case '--repo':
      case '-C':
        options.repo = requireValue(argv, index, token);
        index += 1;
        break;
      case '--base':
        options.base = requireValue(argv, index, token);
        index += 1;
        break;
      case '--stale-days':
        options.staleDays = parseNonNegativeInteger(requireValue(argv, index, token), token);
        index += 1;
        break;
      case '--protected':
        options.protectedPatterns.push(...parseList(requireValue(argv, index, token)));
        index += 1;
        break;
      case '--format':
        options.format = requireValue(argv, index, token);
        if (!['text', 'json'].includes(options.format)) {
          throw new UsageError('--format must be either text or json');
        }
        index += 1;
        break;
      case '--apply':
        options.apply = true;
        break;
      case '--force-gone':
        options.forceGone = true;
        break;
      case '--now':
        options.now = parseDate(requireValue(argv, index, token), token);
        index += 1;
        break;
      default:
        throw new UsageError(`Unknown option: ${token}`);
    }
  }

  return {
    ...options,
    repo: resolve(cwd, options.repo),
    protectedPatterns: [...new Set(options.protectedPatterns)]
  };
}

/**
 * Render the command-line help text with the current package version.
 */
export function usage() {
  return `branch-sweeper ${VERSION}

Usage:
  branch-sweeper [options]

Options:
  -C, --repo <path>       Git repository to inspect. Defaults to the current directory.
      --base <branch>     Branch used for merged checks. Defaults to HEAD.
      --stale-days <n>    Minimum branch age before deletion is considered. Defaults to 30.
      --protected <list>  Comma-separated branch names or simple * globs to keep.
      --format <format>   Output format: text or json. Defaults to text.
      --apply             Delete branches classified as ready.
      --force-gone        Force delete stale gone-upstream branches that are not merged.
  -h, --help              Show this help.
  -v, --version           Show the version.`;
}

function requireValue(argv, index, flag) {
  const value = argv[index + 1];
  if (!value || value.startsWith('--')) {
    throw new UsageError(`${flag} requires a value`);
  }
  return value;
}

function parseList(value) {
  const items = value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  if (items.length === 0) {
    throw new UsageError('--protected requires at least one branch name');
  }

  return items;
}

function parseNonNegativeInteger(value, flag) {
  if (!/^\d+$/.test(value)) {
    throw new UsageError(`${flag} must be a non-negative integer`);
  }

  return Number(value);
}

function parseDate(value, flag) {
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) {
    throw new UsageError(`${flag} must be a valid date`);
  }
  return new Date(timestamp);
}
