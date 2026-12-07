# CI optimization report

## Checklist

- [x] Inventory the original workflows and check public run history.
- [x] Add pull request coverage and gate work by changed files.
- [x] Reduce runner setup and dependency downloads.
- [ ] Validate the workflows and local commands.
- [ ] Document the estimated savings and owner actions.

## Original workflows

The inventory is from `3b02b85` on `development`. The repository has no `AGENTS.md`, separate CI documentation, local composite actions, or CI-only scripts. The unauthenticated GitHub Actions runs endpoint returned HTTP 200 and `total_count: 0`. The costs below estimate one run from its steps. [Public Actions history](https://api.github.com/repos/ubiquity/github-labels-processor/actions/runs?per_page=30)

| Workflow | Triggers | Job and runner | What it verifies | Estimated runner time |
| --- | --- | --- | --- | --- |
| `conventional-commits.yml` (`Conventional Commits`) | Push to any branch or tag | `conventional-commits` (`Conventional Commits`), `ubuntu-latest` | The Ubiquity composite action checks the latest commit message in the push payload. It sets up Node, clones the action repository, installs its dependencies, and runs the validator. | 25–55 seconds |
| `cspell.yml` (`Spell Check`) | Push to any branch or tag | `spellcheck` (`Check for spelling errors`), `ubuntu-latest` | Installs CSpell with `yarn add cspell`, then runs `yarn format:cspell` (`cspell **/*`) using the repository's dictionaries and ignore configuration. | 25–60 seconds |

The original workflow pair uses an estimated 50–115 runner-seconds per eligible push. The repository has no CI test matrix, scheduled workflow, or deployment job.

## Pull request coverage

The `CI` workflow now runs on pull requests, pushes to `development`, and tag pushes. Drafts use the same trigger. The `changes` job reports as `Conventional Commits` and checks the latest commit on every run with a commit to validate. On pull requests it reads the actual head commit from Git. On pushes it uses the last commit in the event payload, as the original action did. The same job computes the spelling scope, so both checks need at most two runners and a skipped spell check still has a workflow result.

Spelling uses the pull request's merge base with its target branch and compares the push's before and after snapshots on `development`. For edits to existing or new Markdown in the repository guidance and TypeScript under `src/`, pull requests pass those files to CSpell. Empty diffs and changes confined to the ignored `yarn-error.log` skip the spelling job. Other paths, including workflows, CI scripts, dependency inputs, toolchain versions, and shared configuration, use the full repository spell command. Relevant pushes and cases where the range or file selection is uncertain also use the full command.

## Runner setup

New runs cancel older runs for the same pull request or push ref. Feature branch pushes are covered by pull request runs once a pull request is open. The changes job fetches history for the merge base and uses the runner's Node installation to validate the commit without installing dependencies. The spelling job uses a shallow checkout and the Node version in `.nvmrc`. Both disable credential persistence. Timeouts are 3 minutes for the changes job and 8 minutes for spelling, with headroom for a cold dependency download and GitHub service delays.

The spelling job uses Yarn 3.8.7 and the versions in `yarn.lock`. It still installs and validates package archives on a cache hit and runs CSpell against the chosen files. The cache key uses the runner, Yarn version, lockfile, package manifest, and toolchain configuration. The original `yarn add cspell` now resolves a dependency requiring Node 22 and fails on Node 20.10.0. Yarn's install refreshes an old TypeScript compatibility patch within the runner checkout. The tracked lockfile and application dependencies are unchanged.
