# Security policy

## Access and identity

Only explicitly public operations may bypass authentication. Protected operations must deny access unless the server authenticates the caller and explicitly authorizes the action on the requested data. A browser route guard cannot grant access. Keep protected behavior closed when a policy is absent or fails.

No identity provider or application roles ship with the starter. The intended integration uses same-origin OIDC with server-managed sessions and CSRF protection for state changes. Do not introduce fallback identities or credentials. Clear private browser data when the active identity changes.

## Exposure and deployment

- Keep secrets in private local environment files or the deployment secret store. Treat frontend configuration as public. Use synthetic credentials and data for tests.
- Validate both sides of the [wire contract](packages/contracts/src/). Return only the intended fields and safe problem responses. Use request IDs for correlation. Exclude credentials, raw requests, URLs and exception details from logs. Redaction cannot reliably remove secrets embedded in arbitrary text.
- Default to same-origin traffic. Allow only required origins without credentials. Trust only known proxies that replace forwarding headers. Review any changes to exposure, request limits or security headers with the deployment configuration.
- Keep runtime and migration privileges separate outside development. Follow the [database runbook](docs/runbooks/database.md) for verified TLS, release roles and recovery.

## Verification and limits

Use [OWASP Top 10](https://owasp.org/Top10/2025/) to review risks when a trust boundary changes. The merge command combines the following checks.

| Risk                           | Automated evidence                                                                                                                                                      | Independent review                                                                                                                                                                                                           |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supply chain and secrets       | `pnpm audit` includes development dependencies. Gitleaks scans tracked working files, non-ignored new files and history reachable from HEAD.                            | Review new packages, build scripts, exceptions and action pins. Unknown advisories, ignored files, index-only edits, other branches and unusual secret formats may escape detection.                                         |
| Injection and unsafe rendering | ESLint rejects direct dynamic evaluation, unsafe Prisma methods and selected raw HTML sinks. PostgreSQL tests round-trip bound values.                                  | Trace indirect calls, dynamic SQL identifiers, rendered URLs and third-party components. Follow [OWASP parameterization guidance](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html). |
| Access and validation          | Supertest exercises malformed and oversized input, missing or failed policies, denied writes and invalid responses. Frontend tests cover guards and safe error mapping. | Model resource ownership and tenant isolation, session expiry, CSRF and alternate access paths. Use the [authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).             |
| Exposure and configuration     | Tests cover error disclosure, log markers, CORS, proxy trust, request limits and database TLS settings.                                                                 | Review real deployment headers, forwarding, privileges, identity infrastructure and telemetry.                                                                                                                               |

Run `pnpm security` for dependency and secret checks alone. Investigate the reported path, rule or advisory. Fix the source, update the lockfile through pnpm and rerun the gate. Keep any dependency override narrow and remove it when upstream resolves the issue. The scanner uses temporary copies and a network-isolated native Gitleaks process. An empty report cannot establish that an application is secure.

## Reporting and review

Report suspected vulnerabilities privately to the repository maintainers. Include affected versions, impact and sanitized reproduction steps. Keep credentials, personal data and exploit details out of public issues. If a credential was disclosed, notify its owner for revocation and rotation.

Use the [protected change review](docs/architecture/enforcement.md#protecting-enforcement) for security controls. Include tests for denied access or safe failure as applicable.
