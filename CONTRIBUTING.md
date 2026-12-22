# Contributing

## Isolate the work

Start a short-lived branch from the current default branch. Substitute your default branch for `main` in the examples below. Use a separate Git worktree for simultaneous tasks. For example, from a clone with an origin remote, run the following.

```sh
git fetch origin
git worktree add -b feature/short-name ../starter-short-name origin/main
cd ../starter-short-name
pnpm install --frozen-lockfile
```

Keep local settings and dependencies separate. Give each concurrent worktree its own local PostgreSQL database and set `DATABASE_URL` in that worktree's `backend/.env`. Follow the [database runbook](docs/runbooks/database.md) for shared table ownership, migration ordering and disposable upgrade checks. Only reconcile unpublished migrations. Remove a clean worktree with `git worktree remove ../starter-short-name` from the original checkout after the work is saved.

## Test in proportion to risk

- For a small fix, reproduce the behavior, add a regression test where useful and run the [target check](README.md#root-commands). Unit tests should assert outcomes. Avoid test counts or line coverage as substitutes for evidence.
- For UI changes, cover interactions, labels and focus. Use Playwright for important journeys across navigation, assets, network or database boundaries.
- For public or protected operations, cover contract compatibility, malformed input, denied callers, observable side effects and safe errors. For schema changes, verify clean installation, upgrade with representative disposable data and recovery.
- Run `pnpm verify:ci` before merge. It requires [local prerequisites](README.md#merge-checks). Keep load measurements separate from pass/fail checks until a workload and requirement justify a budget. Report failures or unavailable checks.

## Review

Keep pull requests focused. Explain the changed behavior, evidence, risks and rollout. Require one independent reviewer. Require a **second independent approval** from the relevant maintainer for protected infrastructure, architecture changes, authentication or authorization, sensitive migrations and CI security changes. Coordinate schema changes with the database owner. Review access decisions wherever implemented, including changes to public contracts or module logic.

Use `pnpm review:protected origin/main` with a current trusted base. Exit 1 flags paths for review. When the checker changes, use the trusted base version as described in [enforcement](docs/architecture/enforcement.md#protecting-enforcement). The report cannot identify every sensitive business decision or authenticate approvals. Keep security details private per [security policy](SECURITY.md).

Update the owning [knowledge source](ARCHITECTURE.md#where-knowledge-belongs) only for changed rules, workflows, public contracts, architecture, security policy, operations or developer instructions. Keep implementation details in code and tests.

## GitHub administrator setup

These controls require repository administration. The committed workflow runs checks and has no deployment credentials.

1. On the default branch, create `.github/CODEOWNERS` using real users or visible teams with write access. Assign `/.github/` including CODEOWNERS itself, `/scripts/`, root configuration, workspace manifests, agent instructions and architecture decisions to engineering maintainers. Assign `/backend/src/app/`, `/backend/src/core/`, `/backend/src/modules/*/index.ts`, `**/*.routes.ts`, `**/*.controller.ts`, `**/*.policy.ts`, `/frontend/src/app/routes/access.ts`, the HTTP client and public contracts to security reviewers. Assign `/backend/src/db/` to database reviewers. Check effective matches, especially overlapping patterns. [GitHub CODEOWNERS documentation](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners).
2. Protect the default branch with a [ruleset or branch protection](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches). Require pull requests, code owner review, fresh approvals after changes, resolved conversations and the successful `verify` job from Quality. Require two approvals globally if path-specific additional approval is unavailable. A code owner can count towards that total. Require an up-to-date branch or merge queue. Block force pushes and restrict bypasses.
3. Keep Actions permissions read-only by default. Disable sending secrets or write tokens to fork pull requests. Require approval for untrusted contributors and use isolated hosted runners. Verify action commit pins against upstream tags when updating. Enable repository secret scanning and push protection where available. Confirm the required job name on the first hosted run. Adjust the workflow branch filter if the default branch is neither `main` nor `master`. Only pushes to the default branch can save the shared dependency cache.
