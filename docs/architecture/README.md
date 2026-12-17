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

## Design for subsequent phases

- Use React Router for navigation, TanStack Query for server state, React Hook Form for forms and CSS Modules with shared tokens for UI. Keep components local until shared responsibilities are clear.
- Validate versioned requests and responses with Zod. Derive OpenAPI 3.1 from the contracts. Return safe RFC 9457 errors through central middleware and redact sensitive fields in structured logs.
- Keep HTTP mapping in controllers, authorization and transactions in services, and persistence in repositories. Review immutable SQL migrations, test clean installs and upgrades, and run migrations separately from application startup.
- Use same-origin OIDC and server-managed sessions with CSRF protection and explicit authorization policies. Keep private settings on the server.

Phase 1 provides startup, configuration, a shared liveness contract and foundation checks. The business layers, ORM, authentication, OpenAPI generation and automated architectural gates are planned work.

## Reference ownership

Read the affected source, contract and tests first. Keep business rules with their owning feature or module. Record consequential changes in individual decision records. Add runbooks only for operational procedures that need them.

- [ADR 001 — Modular monolith and workspace ownership](../decisions/001-workspaces.md)
- [ADR 002 — Compiled runtime contracts](../decisions/002-contracts.md)
