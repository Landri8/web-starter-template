# Web Starter V2

Start with the affected source and its nearest test or contract. For business behavior, check the matching [domain notes](docs/domains/) when present. Follow imports to find existing implementations. Open only the relevant guide or skill when the task needs it. Avoid repeat repository scans and formal plans for small edits.

## Build on what exists

- Use the pinned pnpm from the repository root. See [onboarding](README.md) for setup. Use `pnpm dev` for both apps or `pnpm dev:frontend` or `pnpm dev:backend` for one.
- Keep business code in `frontend/src/features/` or `backend/src/modules/`. Compose through public entry points in each `src/app/`. Obtain human approval before adding applications, workspaces or architectural boundaries. Consult [architecture](ARCHITECTURE.md) for changes to ownership or dependencies.
- Reuse the [shared UI](frontend/src/shared/ui/), tokens and HTTP client in `frontend/src/shared/`. [Extend a control](docs/architecture/frontend.md#extend-the-ui) before duplicating it. Look in `backend/src/core/` for reusable server behavior and `backend/src/db/` for persistence infrastructure.
- Define wire schemas once in `packages/contracts/` and consume its exports. Never import the other app’s implementation.
- For new entries, preview `pnpm generate:feature <name> --scope <scope> --dry-run`. Choose `frontend`, `backend`, `fullstack` or `contracts`. Add `--contracts` to include shared definitions. Check the paths before dropping `--dry-run`. [Generator details](README.md#generate-a-feature).

## Validate the change

- Run focused tests while editing. Use `pnpm check:target <target>` for one workspace (`frontend`, `backend` or `contracts`). Run `pnpm verify` for shared contracts, tooling or cross-workspace changes. For migrations, follow the [database runbook](docs/runbooks/database.md) including isolated integration tests.
- Consult [security policy](SECURITY.md) before changing trust or data exposure. Keep secrets out of output and commits. Never commit generated build artifacts.
- Never bypass a failing check, weaken enforcement or widen ignores to make a change pass. For protected changes, run `pnpm review:protected <base>` against the trusted base and follow [independent review](docs/architecture/enforcement.md#protecting-enforcement).
- Summarize changes, actual checks and unresolved risks briefly.

## Preserve knowledge selectively

Update only the affected source of truth when business rules or workflows, public contracts, architecture, security policy, operations, onboarding or commands change. Keep business knowledge in `docs/domains/` only when worth preserving. Record consequential changes in new [ADRs](docs/decisions/). Leave accepted decisions intact. Routine fixes, styling and internal refactoring need no documentation edits.
