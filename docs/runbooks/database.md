# PostgreSQL operations

## Local setup and roles

Follow the [quick start](../../README.md). For local development, set `DATABASE_URL` once in `backend/.env`. The API, migrations and optional seed command all read this setting. In staging and production, give the release job its own schema-owner credential in `MIGRATION_DATABASE_URL`. Grant the runtime account only the connection, schema usage, table and sequence privileges its modules need. Supply only `DATABASE_URL` to the API. Use a secret store and verified TLS. The runtime requires `sslmode=verify-full` as the only URL parameter outside development. Install trusted CA certificates in the runtime environment.

Prisma 7 uses the pg adapter. The default per-process pool limit is 10. Keep the sum across processes below the PostgreSQL connection budget with headroom for migrations and maintenance. Connection and transaction acquisition wait up to 3 seconds. Statements time out after 5 seconds and interactive transactions after 8 seconds. Use `db.transaction` in services and pass its transaction client into the participating repositories. Prefer typed Prisma operations or tagged `$queryRaw` and `$executeRaw` with bound values. Never interpolate identifiers from user input.

## Team workflow

1. Start from the latest shared migration history. Coordinate schema ownership and order changes affecting the same tables. Add model files under `backend/src/db/schema/`. Keep one generator and datasource in `schema.prisma`.
2. Model required columns, keys, uniqueness, explicit foreign key actions and indexes. Add database checks in reviewed SQL where necessary. Use snake_case storage names, UTC timestamps and exact numeric types for money.
3. Run `pnpm db:validate` then `pnpm db:migrate --name add_example` on the local development database. Set the host and port in the URL authority (`127.0.0.1:5432` by default). Development migration creation rejects connection target overrides in query parameters. This creates SQL for review and can require a shadow database. Inspect locks, data loss and backfills. Apply reviewed SQL with `pnpm db:deploy`, then run `pnpm db:generate`. Clean workspace installs also generate the client.
4. Commit schema and migration together. Never edit an applied migration. If another branch lands first, rebase and reconcile only unpublished migrations. Add a forward repair for deployed changes.
5. Run `pnpm verify` and `pnpm test:integration`. Integration uses a private cluster created by the locally installed `initdb`, run as a non-root user. CI uses PostgreSQL 18. Each invocation generates fresh credentials, chooses a loopback port and stores data in a private temporary directory. It applies the history twice, checks status and schema differences, exercises constraints and transactions, then stops the server and removes its data directory. It ignores any supplied database target. For data changes, also exercise the upgrade against a disposable copy of the prior release with representative data.

The initial migration removes public schema creation privileges from the PUBLIC role. It adds no business tables. Prisma schema comparison does not cover all hand-written SQL. Test those invariants directly.

## Releases

Run `pnpm db:deploy` once in a serialized release job from a locked checkout with the Prisma CLI, schema and migration history. The API deployment directory is for runtime only. Verify `pnpm db:status` and `pnpm db:diff`. Do not use schema push, reset or development migrations on deployed systems. Use expand, backfill and contract steps across compatible releases. Verify recovery before destructive changes. On failure, pause rollout, inspect migration history and the actual schema, and coordinate a reviewed repair before retrying.

## Optional local seed

The starter ships without seed records. `pnpm db:seed` verifies the local database and user inside a transaction and performs no writes. If a project needs fixtures, add idempotent writes after the identity check in [seed.ts](../../backend/src/db/seed.ts).

Seeding requires `APP_ENV=development` and a `DATABASE_URL` with the literal host `127.0.0.1`, an explicit port, and both user and database named `starter`. Never use a tunnel to production.
