# Web Starter V2

Two independently deployable applications share one TypeScript contract package. For local development, use Node.js 24 LTS (24.14 or later in that line), pnpm 12.29.0, Git and a running local PostgreSQL server.

## Quick start

From the root, check `pnpm --version`. If needed, install the pinned CLI with `npm install --global pnpm@12.29.0`.

```sh
pnpm install --frozen-lockfile
cp -n backend/.env.example backend/.env
```

Use a dedicated local database owned by your development role. If you need both, run the following once as a local PostgreSQL administrator. Enter a password for the new `starter` role when prompted.

```sh
createuser --pwprompt starter
createdb --owner=starter starter
```

In `backend/.env`, set `DATABASE_URL` to `postgresql://starter:<encoded-password>@127.0.0.1:5432/starter`. Substitute your URL-encoded password and adjust the role, port and database name if using an existing database.

Apply migrations and start the frontend and backend together from the repository root.

```sh
pnpm db:deploy
pnpm dev
```

Open the [component showcase](http://127.0.0.1:5173). The form validates locally. Use sample values only. [API status](http://127.0.0.1:5173/status) checks [Express health](http://127.0.0.1:3000/api/v1/health) and database readiness through Vite’s proxy. Expect HTTP 200 and `{"status":"ok"}`. This is process liveness only. [Readiness](http://127.0.0.1:3000/api/v1/ready) checks PostgreSQL and returns 503 when unavailable. Use `pnpm dev:frontend` to work on the UI alone.

## Start a project

The starter has no business tables or seed records. The component library and API status page exercise the shared foundation. Replace the index route in [routes.tsx](frontend/src/app/routes/routes.tsx) when the first application page is ready.

Keep domain terminology, business rules and workflow decisions that are hard to infer from code in [docs/domains/](docs/domains/). Use a short file named for the domain when needed. Agents can find it through [AGENTS.md](AGENTS.md). Keep implementation details in contracts, code and tests.

## Generate a feature

Choose one command from the repository root. Add `--dry-run` to preview any command with the same collision checks.

```sh
pnpm generate:feature inventory --scope frontend
pnpm generate:feature inventory --scope backend
pnpm generate:feature inventory --scope fullstack
pnpm generate:feature inventory --scope contracts
pnpm generate:feature inventory --scope fullstack --contracts --dry-run
```

Use 1–48 lowercase ASCII letters, digits and single hyphens, starting with a letter. Reserved directory and device names are rejected. Full-stack creates both application entries. Add `--contracts` to any application scope when wire definitions are needed. An existing target stops the whole plan. To add a missing side, select only that scope.

| Target    | File under its source root               | Starting point                                        |
| --------- | ---------------------------------------- | ----------------------------------------------------- |
| Frontend  | `frontend/src/features/<name>/index.tsx` | Page using the shared empty state                     |
| Backend   | `backend/src/modules/<name>/index.ts`    | Unmounted Express router with no endpoints            |
| Contracts | `packages/contracts/src/<name>/index.ts` | Typed operations collection with no declared behavior |

Compose public entries in each `src/app/` when requirements are known. Define wire schemas before adding explicit package exports and registering operations with OpenAPI. The generator leaves manifests, routes, database files, policies and documentation alone.

## Root commands

| Command                                     | Effect                                                                                                                  |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev:frontend`, `pnpm dev:backend`     | Start one app and watch contracts                                                                                       |
| `pnpm build`                                | Build contracts, then both apps                                                                                         |
| `pnpm build:frontend`, `pnpm build:backend` | Build one production target and its contracts                                                                           |
| `pnpm format`, `pnpm format:check`          | Write formatting or check without editing                                                                               |
| `pnpm measure:frontend`                     | Build the UI and measure gzip JavaScript for the entry and first route                                                  |
| `pnpm lint`, `pnpm typecheck`, `pnpm test`  | Run typed ESLint, strict TypeScript or Vitest                                                                           |
| `pnpm check:naming`                         | Check file and directory names along with placement and workspace structure                                             |
| `pnpm check:architecture`                   | Check structure, import boundaries and cycles                                                                           |
| `pnpm check:contracts`                      | Target contracts, including the OpenAPI schema tests                                                                    |
| `pnpm test:generator`                       | Test generation and rejection cases in temporary workspaces                                                             |
| `pnpm check`                                | Run architecture, formatting, lint, type and duplicate checks                                                           |
| `pnpm check:target frontend`                | Check global architecture, then formatting, lint, types and tests for one target. Also accepts `backend` or `contracts` |
| `pnpm verify`                               | Validate Prisma, run static checks, tests and production builds                                                         |

Use a target check for a one-sided change. Run `pnpm verify` for changes spanning workspaces or tooling.

### Merge checks

Use a full Git clone on macOS or Linux. Add PostgreSQL server tools (`initdb`, `pg_ctl`, `createdb`), Gitleaks 8.30.1 and actionlint 1.7.12 to your `PATH`. CI also installs ShellCheck and Pyflakes for workflow script checks. The scanners run offline using sandbox-exec on macOS or bubblewrap (`bwrap`) with network namespace support on Linux. The dependency audit requires registry access. After the frozen install, run `pnpm browser:install` once for the pinned headless Chromium revision. On Linux hosts missing system libraries, use `pnpm --filter @starter/backend exec playwright install --with-deps chromium --only-shell` with permission to install OS packages.

**Run `pnpm verify:ci` before merging.** The [Quality workflow](.github/workflows/quality.yml) runs this gate independently. See [contributing](CONTRIBUTING.md) for review and repository settings.

| Command                | Purpose                                                                   |
| ---------------------- | ------------------------------------------------------------------------- |
| `pnpm security`        | Audit the lockfile and scan candidate files and Git history for secrets   |
| `pnpm check:workflows` | Validate GitHub Actions with actionlint                                   |
| `pnpm test:e2e`        | Build and exercise the UI and API with Chromium and disposable PostgreSQL |
| `pnpm measure`         | Run the [local performance sample](docs/runbooks/performance.md)          |

Use `pnpm test:integration` for clean PostgreSQL migration and transaction tests. Run `pnpm api:generate` to regenerate `backend/dist/openapi.json`. See the [database runbook](docs/runbooks/database.md) for schema changes and release sequencing.

See the [enforcement matrix](docs/architecture/enforcement.md) for focused checks, exceptions and protected changes.

## Configuration

Use each directory's `.env.example` as a template. Keep local values in ignored files.

- **Frontend** reads `frontend/.env` and mode overrides such as `.env.staging`. Only use public values. Vite embeds every exposed `VITE_PUBLIC_` variable in browser code. `VITE_PUBLIC_APP_NAME` overrides the page title.
- **Backend** reads the database URL from `backend/.env` during development. See the [quick start](#quick-start) for setup. Defaults are `APP_ENV=development`, `HOST=127.0.0.1` and `PORT=3000`. If you change the API address, adjust the proxy in `frontend/vite.config.ts`.

## Release artifacts

- Serve `frontend/dist/` as static files. Use `pnpm build:staging` for the staging UI or `pnpm build:frontend` for production. Forward same-origin `/api/` requests to Express. Serve `index.html` for unmatched page navigations such as `/status`, excluding API and asset requests.
- Run `pnpm deploy:backend` to rebuild a self-contained `.deploy/backend/` including production dependencies. Copy the complete directory preserving links. Inject a runtime-only `DATABASE_URL` with `?sslmode=verify-full`, `APP_ENV=staging` or `APP_ENV=production`, `NODE_ENV=production`, and the desired `HOST` and `PORT` at runtime. Run `node dist/app/server.js` from that directory. To run a compiled build in the workspace, use `pnpm start:backend`.

## Repository guidance

Use [architecture](ARCHITECTURE.md) for ownership and decisions, and [security policy](SECURITY.md) for access, data handling and reporting.

[AGENTS.md](AGENTS.md) is the shared project instruction file. Codex and Antigravity discover skills under `.agents/skills/`. Claude Code imports the same instructions through `CLAUDE.md` and uses a thin adapter under `.claude/skills/`. If automatic discovery is disabled, open the [access review](.agents/skills/review-access-change/SKILL.md) directly when changing permissions or identity handling.
