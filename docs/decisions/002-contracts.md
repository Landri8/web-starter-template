# 002 — Compiled runtime contracts

Accepted for Phase 1.

TypeScript types disappear at runtime, and the browser and API can run different releases. Publish Zod schemas, operation paths and inferred types through explicit subpath exports of the private `@starter/contracts` workspace. Keep persistence and framework types private to the applications.

Build ESM and declarations before consumers. Watch the same output in development. Vite bundles the browser imports and pnpm deploy includes the compiled package with the server. This adds a build dependency but removes runtime reliance on workspace source paths. Preserve wire compatibility when releasing the two apps separately.
