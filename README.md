# branch-sweeper

`branch-sweeper` is a dependency-free Node.js CLI for finding local Git branches that are likely safe to remove. It checks the current branch, protected branch names, upstream tracking state, merge status, and commit age before producing a cleanup plan.

The default mode is read-only. It prints the branches it would delete, the branches that need a manual review, and the branches it keeps.

## Why I built it

Long-lived development machines collect local branches from closed pull requests, deleted remotes, experiments, and old context switches. `git branch --merged` is useful, but it does not explain upstream drift, age, or protected-branch rules. This tool turns those signals into a conservative cleanup report.

## Install

```sh
npm install -g branch-sweeper
```

You can also run it directly from a checkout:

```sh
node ./src/cli.js --repo .
```

## Usage

```sh
branch-sweeper --repo .
branch-sweeper --repo . --base origin/main --stale-days 45
branch-sweeper --repo . --format json
branch-sweeper --repo . --apply
```

Useful options:

```text
--repo <path>          Git repository to inspect. Defaults to the current directory.
--base <branch>        Branch used for merged checks. Defaults to HEAD.
--stale-days <days>    Minimum branch age before deletion is considered. Defaults to 30.
--protected <list>     Comma-separated branch names or simple * globs to keep.
--format <text|json>   Output format. Defaults to text.
--apply                Delete branches that are classified as ready.
--force-gone           Allow force deletion of stale branches whose upstream is gone.
```

## Safety model

A branch is marked `ready` only when it is not the current branch, not protected, old enough, and either merged into the selected base or explicitly allowed as a stale gone-upstream branch with `--force-gone`.

Branches with local commits ahead of upstream, missing merge proof, unknown dates, or only a gone upstream signal are marked `review` instead of being deleted.

Protected branch defaults:

```text
main, master, trunk, develop, dev, release, production
```

## JSON output

```sh
branch-sweeper --format json
```

The JSON report includes summary counts, per-branch reasons, suggested Git commands, and apply results when `--apply` is used.

## Development

```sh
npm install
npm run ci
```

The project uses only built-in Node.js modules and the Node test runner.
