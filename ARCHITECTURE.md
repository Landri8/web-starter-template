# Architecture

The frontend and backend deploy independently behind one origin. The Express application is a modular monolith with a single PostgreSQL database. The repository root coordinates builds and checks. Adding applications, packages or architectural boundaries requires explicit human approval.

## Ownership and dependency direction

| Path                            | Responsibility                                                    | May depend on                                                           |
| ------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `frontend/src/app/`             | Entry point, routes, providers and composition                    | Feature public APIs, shared code, contracts                             |
| `frontend/src/features/<name>/` | All frontend business behavior                                    | Own internals, shared code, contracts                                   |
| `frontend/src/shared/`          | Domain-independent UI, configuration and transport                | Shared code and contracts                                               |
| `backend/src/app/`              | Process startup, middleware, routes and composition               | Modules, core, database infrastructure and contracts                    |
| `backend/src/modules/<name>/`   | All backend business behavior                                     | Own internals, core, contracts and database access through repositories |
| `backend/src/core/`             | Reusable HTTP, security, configuration and logging infrastructure | Core and contracts                                                      |
| `backend/src/db/`               | Prisma client, schema, migrations and transaction infrastructure  | Database tooling and injected configuration                             |
| `packages/contracts/`           | Public wire schemas, paths and inferred DTOs                      | Framework-independent libraries such as Zod                             |

Create optional directories when first needed. Keep imports acyclic. Compose features in the app. Cross-module operations require an approved public API, with writes owned by the responsible module. Each application uses private `#` import aliases declared in its package manifest. Never import another workspace's source by path.

## Engineering decisions

- Use React Router for navigation, TanStack Query for server state, React Hook Form for forms and CSS Modules with shared tokens for UI. See the [frontend guide](docs/architecture/frontend.md) for component reuse, route guards and data fetching.
- Validate versioned requests and responses with Zod. Derive OpenAPI 3.1 from the contracts. Return safe RFC 9457 errors through central middleware and redact sensitive fields in structured logs.
- Keep HTTP mapping in controllers, authorization and transactions in services, and persistence in repositories. Review immutable SQL migrations, test clean installs and upgrades, and run migrations separately from application startup.
- Apply the [security policy](SECURITY.md) at trust boundaries. Browser navigation and server authorization are independent.

## Request lifecycle

- [Server startup](backend/src/app/server.ts) validates settings, creates a bounded database pool and drains on shutdown. Startup never applies migrations. Liveness checks the process and readiness probes the database.
- [Application composition](backend/src/app/create-app.ts) installs request correlation, security controls, request limits, logging and error handling. [Operation handlers](backend/src/core/http/operation.ts) validate parameters, query and body, enforce access and parse the response before serialization.
- [Shared operations](packages/contracts/src/common/) drive the frontend client, Express registrations and generated OpenAPI document. Extend the contract and generator together when supporting new media or success statuses.

## Where knowledge belongs

| Question                                                            | Authoritative source                                                                                                                 |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| How do I set up or run the project?                                 | [README](README.md)                                                                                                                  |
| Why was a consequential choice made?                                | [Decision records](docs/decisions/). Preserve accepted ADRs and link a new decision to the one it supersedes.                        |
| What business rule or workflow must survive implementation changes? | A focused document under [domains](docs/domains/) when the rule needs explanation beyond tests. No document per feature is required. |
| What does the system accept or store?                               | Exported contracts, [schema](backend/src/db/schema/), [migrations](backend/src/db/migrations/), source and tests                     |
| How do I operate it?                                                | Task-specific [runbooks](docs/runbooks/), including [PostgreSQL](docs/runbooks/database.md)                                          |
| Which checks enforce the boundaries?                                | [Engineering enforcement](docs/architecture/enforcement.md) and its linked validators                                                |

- [ADR 001 — Modular monolith and workspace ownership](docs/decisions/001-workspaces.md)
- [ADR 002 — Compiled runtime contracts](docs/decisions/002-contracts.md)
