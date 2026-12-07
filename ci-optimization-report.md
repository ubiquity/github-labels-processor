# CI optimization report

## Checklist

- [x] Inventory the original workflows and check public run history.
- [x] Add pull request coverage and gate work by changed files.
- [x] Reduce runner setup and dependency downloads.
- [x] Validate the workflows and local commands.
- [x] Document the estimated savings and owner actions.

## Original workflows

The inventory is from `3b02b85` on `development`. The repository has no `AGENTS.md`, separate CI documentation, local composite actions, or CI-only scripts. The unauthenticated GitHub Actions runs endpoint returned HTTP 200 and `total_count: 0`. The costs below estimate one run from its steps. [Public Actions history](https://api.github.com/repos/ubiquity/github-labels-processor/actions/runs?per_page=30)

| Workflow | Triggers | Job and runner | What it verifies | Estimated runner time |
| --- | --- | --- | --- | --- |
| `conventional-commits.yml` (`Conventional Commits`) | Push to any branch or tag | `conventional-commits` (`Conventional Commits`), `ubuntu-latest` | The Ubiquity composite action checks the latest commit message in the push payload. It sets up Node, clones the action repository, installs its dependencies, and runs the validator. | 25–55 seconds |
| `cspell.yml` (`Spell Check`) | Push to any branch or tag | `spellcheck` (`Check for spelling errors`), `ubuntu-latest` | Installs CSpell with `yarn add cspell`, then runs `yarn format:cspell` (`cspell **/*`) using the repository's dictionaries and ignore configuration. | 25–60 seconds |

The original workflow pair uses an estimated 50–115 runner-seconds per eligible push. The repository has no CI test matrix, scheduled workflow, or deployment job.

## Pull request coverage

The `CI` workflow now runs on pull requests, pushes to `development`, and tag pushes. Drafts use the same trigger. The `changes` job reports as `Conventional Commits` and checks the latest commit on every run with a commit to validate. On pull requests it reads the actual head commit from Git. On pushes it uses the last commit in the event payload, as the original action did. The same job computes the spelling scope, so both checks need at most two runners and a skipped spell check still has a workflow result.

Spelling uses the pull request's merge base with its target branch and compares the before and after snapshots on pushes. Pull requests pass changes to `README.md`, this report, and regular TypeScript files under `src/` to CSpell. Empty diffs and changes confined to the ignored `yarn-error.log` skip the spelling job. Other paths, including workflows, CI scripts, dependency inputs, toolchain versions, and shared configuration, use the full repository spell command. Relevant pushes and cases where the range or file selection is uncertain also use the full command. A commit-message failure leaves the independent spelling decision in place.

## Runner setup

New runs cancel older runs for the same pull request or push ref. Feature branch pushes are covered by pull request runs once a pull request is open. The changes job fetches history for the merge base and uses the runner's Node installation to validate the commit without installing dependencies. The spelling job uses a shallow checkout and the Node version in `.nvmrc`. Both disable credential persistence. Timeouts are 3 minutes for the changes job and 8 minutes for spelling, with headroom for a cold dependency download and GitHub service delays.

The spelling job uses Yarn 3.8.7 and the versions in `yarn.lock`. It still installs and validates package archives on a cache hit and runs CSpell against the chosen files. The cache key uses the runner, Yarn version, lockfile, package manifest, and toolchain configuration. The original `yarn add cspell` now resolves a dependency requiring Node 22 and fails on Node 20.10.0. Yarn's install refreshes an old TypeScript compatibility patch within the runner checkout. The tracked lockfile and application dependencies are unchanged.

## Validation

| Example pull request change set | Conventional Commits | Check for spelling errors |
| --- | --- | --- |
| Docs only, `README.md` | Runs on the latest commit | Runs on `README.md` alone |
| One source area, `src/tools/toggle-label.ts` | Runs on the latest commit | Runs on `src/tools/toggle-label.ts` alone |
| Workflow only, `.github/workflows/ci.yml` | Runs on the latest commit | Runs the full `format:cspell` command |
| Ignored log only, `yarn-error.log` | Runs on the latest commit | Reports skipped |

- `actionlint -color` with the checksum-verified official 1.7.12 release linted all workflow files from the repository root. Exit 0 with no diagnostics. PyYAML parsed the workflow and confirmed the triggers, job names, runner types, and timeouts.
- Temporary Git histories confirmed the scope decisions for docs, nested TypeScript, workflows, the lockfile, `.nvmrc`, and `.cspell.json`. They also covered a changed target branch, a default branch push, an empty diff, an ignored log, a new tag, an unavailable prior commit, and a renamed file containing a newline.
- The local commit validator matched the original action on 92 push messages, including development history and invalid examples. It also passed empty push payloads and distinguished valid and invalid Git pull request heads.
- On Node 20.10.0, Yarn 3.8.7 completed `install --no-immutable` locally. `yarn run format:cspell` passed on all 27 files, and both single-file spelling examples passed. An intentional typo in a temporary source file failed both spelling modes. A missing changed-file output or a package manifest with its own CSpell settings fell back to the full command.
- GitHub Actions execution has yet to be observed for the updated workflow. GitHub's pull request event also has platform exceptions for explicit CI skip directives and merge conflicts. [GitHub Actions events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request) · [Skipping workflow runs](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/skip-workflow-runs)

## Estimated savings and owner actions

The local dependency install took about 15 seconds cold and 7 seconds with package archives available. The full spelling command took about 3 seconds. With checkout, runner setup, and cache transfer, the new runner time is estimated at 8–15 seconds for `Conventional Commits` and 15–35 seconds for `Check for spelling errors` with a warm cache.

**Typical pull request savings are estimated at 0.8 runner-minutes.** The midpoint of the original 50–115 seconds for a comparable feature push is about 83 seconds. The midpoint of the updated 23–50 seconds for one source or docs pull request run is about 37 seconds. At **10 such pull requests per month**, that comes to **about 8 runner-minutes per month**. These are elapsed runner-time estimates before billing rounding. They exclude additional savings from ignored changes or superseded runs. Public pull request history shows zero openings in the preceding 12 months, so the monthly figure describes a future workload scenario. [Public pull request history](https://api.github.com/repos/ubiquity/github-labels-processor/pulls?state=all&per_page=30)

The check names are `Conventional Commits` and `Check for spelling errors`. If a repository rule selects the former `Conventional Commits` or `Spell Check` workflow by name or file, update it to select `CI` at `.github/workflows/ci.yml`.
