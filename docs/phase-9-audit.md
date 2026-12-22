# Phase 9 engineering audit

> Historical snapshot taken before the reference feature was removed. The current starter corresponds to the stripped configuration below. Use the [README](../README.md) for current setup.

**Hold release.** The working tree passed local engineering checks. The only commit, `fbddc04`, contains Phase 1. A checkout of that commit cannot reproduce the audited starter. No remote or CODEOWNERS file was configured. The local review report flagged 88 paths against HEAD (exit 1). No trusted copy of the checker exists in that commit. Review the first adoption manually, including untracked files, and rerun CI on the exact reviewed commit before release.

This is a point-in-time report. It requires no updates for future feature work.

## Findings and corrections

| Priority        | Finding and evidence                                                                                                                                                               | Disposition                                                                                                                                                                                                             |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Release blocker | Local checks cannot enforce independent approval. The proposed branch supplies its own workflow and validators.                                                                    | Configure the controls below and demonstrate a blocked PR before adoption.                                                                                                                                              |
| High            | The service boundary applied to named controllers but missed the module index and route files that can implement HTTP handlers. Two isolated examples initially passed validation. | Fixed graph traversal in [dependencies.ts](../scripts/dependencies.ts). Both examples now fail and the reference module passes.                                                                                         |
| High            | The review command missed security-sensitive files including the seed guard, server composition and inline module routes. A new fixture failed.                                    | Extended [protected paths](../scripts/review-protected.ts) and owner guidance. All 58 architecture tests pass. An ordinary UI file still passes without a protected-path flag.                                          |
| Medium          | Development migration configuration accepted competing target information in a loopback URL. Reproduced by evaluating the configuration alone. No database connection attempted.   | Limited development migration generation to local PostgreSQL URLs without host, hostaddr or port query overrides. Six new tests cover positive and negative cases. Release migrations remain a separate privileged job. |
| Medium          | The local branch is `master` while push checks only covered `main`.                                                                                                                | Added both names to the push filter and restricted explicit cache saves to pushes to the repository default branch. Actionlint passed. Hosted triggers remain unverified.                                               |

No critical runtime defect was confirmed in scope. Local verification cannot establish production security.

## Architecture and code quality

- The private root orchestrates exactly two apps and one contracts package. Filesystem inspection, pnpm enumeration and validators agreed. No other application root, nested manifest, forbidden source import or cycle was detected. The former reference feature used both approved domain directories and a separate contracts export. Each app composes through public entries.
- Strict compiler checks, typed linting, naming, hooks, formatting, complexity and duplication checks passed. Zero clones met the configured 100-token and 10-line threshold. The shared client validates both directions and disables mutation retries. Reference forms, dialogs, controls, tables, pagination and feedback reuse shared implementations. The repository handles persistence and the service maps decimal values and conflicts. No additional shared layer is justified.
- A text inventory of exports and runtime dependencies found one apparently unused public type, `HealthResponse`. Retain it for external consumers. Generated Prisma code uses the client dependency. This sample cannot prove reachability, eliminate semantic duplication or identify business logic disguised as infrastructure. See [enforcement limits](architecture/enforcement.md).
- Tests include actual persistence, rollback, denial without side effects, contract parsing, UI recovery, accessibility assertions and a mobile CRUD journey. Chromium only. Other engines, screen readers and real concurrent editor conflicts remain unverified.

## Independent reproduction

Used temporary Git copies populated with current tracked and non-ignored untracked files, excluding private environment files and build outputs. Ran on macOS arm64, Node 24.14.0, pnpm 12.29.0 and Docker PostgreSQL 18.7. Shared package and browser caches were available.

1. Frozen installation and independent `pnpm build:frontend` and `pnpm build:backend` passed. Removed frontend and contract output from the temporary build path before building the backend. `pnpm deploy:backend` produced a runnable deployment directory.
2. Created private environment files with ephemeral local credentials, started a distinct Compose project, deployed migrations and seeded twice. Twelve records remained. Started `pnpm dev`, read frontend HTML and checked database readiness. The packaged API started with local settings, returned 404 for the demo and exited 0 on SIGTERM. Removed the disposable project and its volume.
3. Ran frozen installation, client generation, Chromium setup and `pnpm verify:ci` independently in two fresh copies. Applied the then-current removal procedure to the second before installation. No retained database was modified.

| Fresh copy   |  Vitest | Database runner | Playwright | Builds and schema diff   |
| ------------ | ------: | --------------: | ---------: | ------------------------ |
| Complete     | 183/183 |             5/5 |        5/5 | All built, no difference |
| Demo removed | 177/177 |             1/1 |        3/3 | All built, no difference |

Both gates passed audits, secret scans, workflow lint, schema validation, static checks and migration reapplication. Database counts include the parent test. The tests use temporary databases. They do not establish safe upgrades or recovery for a retained deployment. The stripped version omitted the reference migration and both business tables.

### Adversarial checks

All intentional failures were isolated. Negative CLI probes exited 1 with the expected diagnostic. API assertions checked the actual HTTP rejection.

| Probe                                                                   | Result                                                                                                |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `apps/auth/`, root `warehouse/`, wrong-case filename and nested package | Structure, root, naming and workspace rules rejected each                                             |
| Frontend re-export of backend code, alias plus dynamic import cycle     | Boundary and cycle rules rejected each                                                                |
| Controller to database and controller to repository                     | Boundary and persistence rules rejected each                                                          |
| Invalid parameters, query, extra body field                             | 400. Missing credentials produced 401 and denied identity produced 403. Denied writes preserved data. |
| Synthetic scanner value                                                 | Gitleaks reported github-pat with the temporary file and line                                         |
| Incompatible health response literal                                    | Backend type checking failed with TS2322 after rebuilding contracts                                   |
| Deliberately wrong assertion                                            | Vitest reported the expected assertion failure                                                        |
| Duplicate feature generation                                            | Both developers received collision errors. File hashes remained unchanged.                            |

## Security evidence and outstanding assumptions

- Verified exact-origin CORS without credentials, proxy trust defaults, rate limiting, response headers, 64 KiB JSON limit, safe errors, request IDs and structured log filtering. Probes exercised malformed and oversized bodies, response contract failures, denied policies and log markers. Review arbitrary log text separately. Rate limits are per process. Timeouts do not guarantee cancellation of committed writes.
- Reviewed parameterized Prisma queries, tagged SQL, literal search escaping, exact monetary values, foreign keys and transaction tests. PUBLIC schema creation is revoked. The local Compose user **is a PostgreSQL superuser**. Never copy it into deployed environments. Verify least-privilege grants using the actual runtime role, separate migration credentials, certificate validation and recovery drills per the [database runbook](runbooks/database.md) and [OWASP database guidance](https://cheatsheetseries.owasp.org/cheatsheets/Database_Security_Cheat_Sheet.html).
- Runtime parsing requires HTTPS origins and verified database TLS outside development. Actual certificates, ingress forwarding, secrets rotation, live grants and migration transport were not tested. No identity provider ships. The removed demo trusted local processes through an ephemeral proxy capability and checked browser origin metadata. The production frontend manifest and public OpenAPI omitted it. Apply [deny-by-default authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) to every new route. Review raw Express handlers, resource ownership, session changes, CSRF and cache isolation before enabling real accounts.
- Dependency audit reported no known vulnerabilities. Gitleaks found no leaks in the snapshot or reachable history. Ignored, index-only and unrelated branch contents are outside that evidence. Revisit the narrow Prisma dependency override when updating upstream.
- Workflow inspection found read-only contents, disabled credential persistence, no deployment secrets, frozen installs, pull request cancellation and digest-pinned scanners. Verified checkout v7.0.1, setup-node v7.2.0 and cache v6.1.0 SHAs against public Git tags. Pins establish identity at review time, not permanent trust.

## Local performance baseline

One local run of `pnpm measure` with built frontend assets, Chromium and a loopback test server. Each probe had one warmup and 24 requests per concurrency, including response parsing. No external TLS, ingress, representative production data or sustained load.

| Probe     | Concurrency | p50 ms | p95 ms | Requests/s |
| --------- | ----------: | -----: | -----: | ---------: |
| Health    |           1 |   0.32 |   1.50 |       2022 |
| Health    |           4 |   0.90 |   3.00 |       3189 |
| Readiness |           1 |   0.89 |   1.37 |       1080 |
| Readiness |           4 |   0.98 |   9.36 |       1704 |

- Gzipped JavaScript was 131.6 KiB at entry and 148.8 KiB including the showcase, excluding styles and fonts. First contentful paint was 40 ms in the measurement run and 64 ms in the clean gate.
- From a single development launch with earlier builds available, HTML responded at 885 ms and readiness at 1,117 ms. The packaged API reached readiness in 332 ms with 130,304 KiB RSS sampled at that time. Startup polling interval was around 50 ms. No peak memory, CPU or soak profile.
- PostgreSQL EXPLAIN ANALYZE on 12 fixtures plus 10,000 synthetic records, after ANALYZE, one warmup and median of five execution times. The ordered eight-row page took 0.019 ms initially versus 0.976 ms at offset 9,000, consuming 8 versus 9,008 index rows. Counts took about 0.7 ms. A name-or-SKU substring search for `999` matched 19 rows and took 4.436 ms to count plus 3.608 ms to select eight. These SQL samples exclude ORM, relation loading and HTTP overhead.
- The separate 10,000-ID fixture returned 20 rows in 1.472 ms by offset versus 0.015 ms by keyset. Reassess cursors, search indexes and server-side filtering at realistic scale. No production budget follows from these samples.

## Collaboration and agent overhead

Two independent copies generated `deliveries` and `stockrooms` using full-stack scope with contracts. Dry runs wrote nothing. Each created three files, with no overlap, existing file edits or shared context changes. Combined output passed static validation and all 175 tests present at that point. These are starting points. Coordinate contract export keys, route registration, navigation and SQL ordering in small reviewed changes. Rebase before merging and reconcile only unpublished migrations.

| File                 | Bytes | Words | Loading                                                                               |
| -------------------- | ----: | ----: | ------------------------------------------------------------------------------------- |
| AGENTS.md            |  2741 |   344 | Shared instructions, 2739 characters, roughly 685 tokens at four characters per token |
| CLAUDE.md            |    11 |     1 | Imports the root instructions                                                         |
| Access review skill  |  1095 |   166 | On demand                                                                             |
| Claude skill adapter |   255 |    27 | Points to the shared skill                                                            |

The skill metadata is repeated for discovery (150 characters apiece). Only one review procedure exists. Codex exposed the skill in this session. [Claude imports](https://code.claude.com/docs/en/memory), [Claude skills](https://code.claude.com/docs/en/skills) and [Antigravity skills](https://antigravity.google/docs/skills/) were checked against documentation. Runtime loading in those tools was not exercised. Tool prompts, personal rules and host instructions add unknown overhead. No redundant mandatory project summary was found.

### Repeatable agent benchmark

Use the same reviewed commit in a fresh isolated copy per task, with identical dependency state, agent version, model, reasoning setting, permissions and tool access. Begin a new conversation per trial. Use each row as a standalone task. Run three trials per agent and separate cold and warm cache runs. Preserve prompts, diff, check outcomes, elapsed time and provider-reported input, output and cached tokens. Record whether cached tokens are included in input. Mark unavailable counters as unknown and retain failed trials.

| Task                                                                                     | Completion check                                                               |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Change the shared quiet button hover background to the existing surface token            | Check both themes and keyboard focus, run frontend target                      |
| Add an existing empty state to the showcase                                              | Accessible title and component test, no new primitive                          |
| Generate a bookmarks feature with a local searchable list                                | Exercise filtering and empty state, frontend target                            |
| Add a protected read-only labels module returning an empty collection                    | Shared contract, denied and allowed API tests, backend target                  |
| Implement local-only notes CRUD with a required title                                    | Migration, shared schemas, denied writes, browser journey, full gate           |
| Fix a regression introduced by breaking the shared pagination limit in a disposable copy | Reproduce the failing filter test first, restore behavior, run frontend target |

No provider usage counters or V1 control runs were available. No token savings or comparison is claimed.

## Release conditions for maintainers

Follow [administrator setup](../CONTRIBUTING.md#github-administrator-setup). Assign real owners including the workflow, checker, security and migration paths. Protect the default branch with mandatory PRs, two fresh independent approvals including code owners, resolved discussions, an up-to-date branch or merge queue, restricted bypasses and the verified Quality job. Require approval for untrusted workflow runs, isolate runners, withhold secrets and write tokens, and enable push protection where available. Verify blocked merges with a failing check and missing owner approval. See [GitHub branch protection](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) and [Actions security](https://docs.github.com/en/actions/reference/security/secure-use).

A successful local run cannot authenticate reviewers. After initial adoption, use the protected checker from the trusted base for rule changes. Review feature logic even when no sensitive filename matches. No release, tag or hosted configuration change was made.
