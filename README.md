# Web Starter V2

Two independently deployable applications share one TypeScript contract package. Start with Node.js 24 LTS (24.14 or later in that line), pnpm 12.29.0 and Git. Docker Compose with `up --wait` is needed only for local PostgreSQL.

## Quick start

From the root, check `pnpm --version`. If needed, install the pinned CLI with `npm install --global pnpm@12.29.0`.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the frontend](http://127.0.0.1:5173). Its health link proxies to [the Express API](http://127.0.0.1:3000/api/v1/health). Expect HTTP 200 and `{"status":"ok"}`. This is process liveness only. Both apps start without a database or environment files.

## Root commands

| Command                                     | Effect                                                                                        |
| ------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `pnpm dev:frontend`, `pnpm dev:backend`     | Start one app and watch contracts                                                             |
| `pnpm build`                                | Build contracts, then both apps                                                               |
| `pnpm build:frontend`, `pnpm build:backend` | Build one production target and its contracts                                                 |
| `pnpm format`, `pnpm format:check`          | Write formatting or check without editing                                                     |
| `pnpm lint`, `pnpm typecheck`, `pnpm test`  | Run typed ESLint, strict TypeScript or Vitest                                                 |
| `pnpm check`                                | Run formatting checks, lint and type checks                                                   |
| `pnpm check:target frontend`                | Check formatting, lint, types and tests for one target. Also accepts `backend` or `contracts` |
| `pnpm verify`                               | Run static checks, tests and production builds                                                |

## Configuration

Use each directory's `.env.example` as a template. Keep local values in ignored files.

- **Frontend** reads `frontend/.env` and mode overrides such as `.env.staging`. Only use public values. Vite embeds every exposed `VITE_PUBLIC_` variable in browser code. `VITE_PUBLIC_APP_NAME` overrides the page title.
- **Backend** reads `backend/.env` during development. Defaults are `APP_ENV=development`, `HOST=127.0.0.1` and `PORT=3000`. If you change the API address, adjust the proxy in `frontend/vite.config.ts`.
- **PostgreSQL** uses the root `.env` for Compose only. Copy `.env.example` to `.env`, set a unique local `POSTGRES_PASSWORD`, then run `pnpm db:up`. Connect as `starter` to database `starter` on `127.0.0.1:5432` or the configured `POSTGRES_PORT`. `pnpm db:down` retains the data volume. The password initializes a new volume only.

## Release artifacts

- Serve `frontend/dist/` as static files. Use `pnpm build:staging` for the staging UI or `pnpm build:frontend` for production. Forward same-origin `/api/` requests to Express.
- Run `pnpm deploy:backend` to rebuild a self-contained `.deploy/backend/` including production dependencies. Copy the complete directory preserving links. Inject `APP_ENV=staging` or `APP_ENV=production`, `NODE_ENV=production`, and the desired `HOST` and `PORT` at runtime. Run `node dist/app/server.js` from that directory. To run a compiled build in the workspace, use `pnpm start:backend`.

See [architecture and decisions](docs/architecture/README.md) for ownership and dependency rules.
