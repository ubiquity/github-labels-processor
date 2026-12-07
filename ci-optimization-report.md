# CI optimization report

## Checklist

- [x] Inventory the original workflows and check public run history.
- [ ] Add pull request coverage and gate work by changed files.
- [ ] Reduce runner setup and dependency downloads.
- [ ] Validate the workflows and local commands.
- [ ] Document the estimated savings and owner actions.

## Original workflows

The inventory is from `3b02b85` on `development`. The repository has no `AGENTS.md`, separate CI documentation, local composite actions, or CI-only scripts. The unauthenticated GitHub Actions runs endpoint returned HTTP 200 and `total_count: 0`. The costs below estimate one run from its steps. [Public Actions history](https://api.github.com/repos/ubiquity/github-labels-processor/actions/runs?per_page=30)

| Workflow | Triggers | Job and runner | What it verifies | Estimated runner time |
| --- | --- | --- | --- | --- |
| `conventional-commits.yml` (`Conventional Commits`) | Push to any branch or tag | `conventional-commits` (`Conventional Commits`), `ubuntu-latest` | The Ubiquity composite action checks the latest commit message in the push payload. It sets up Node, clones the action repository, installs its dependencies, and runs the validator. | 25–55 seconds |
| `cspell.yml` (`Spell Check`) | Push to any branch or tag | `spellcheck` (`Check for spelling errors`), `ubuntu-latest` | Installs CSpell with `yarn add cspell`, then runs `yarn format:cspell` (`cspell **/*`) using the repository's dictionaries and ignore configuration. | 25–60 seconds |

The original workflow pair uses an estimated 50–115 runner-seconds per eligible push. The repository has no CI test matrix, scheduled workflow, or deployment job.
