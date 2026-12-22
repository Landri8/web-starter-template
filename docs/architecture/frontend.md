# Frontend guide

Run `pnpm dev:frontend` for the [showcase](../../frontend/src/app/routes/showcase.tsx). Use `pnpm dev` for both the UI and the [status page’s API](../../frontend/src/app/routes/status.tsx). Both routes are lazy. Register pages in `app/routes`, keep providers in `app/providers` and use the application shell and `Page` in `app/layouts` for navigation, titles and focus. Compose business pages from feature public exports.

## Extend the UI

1. Check the showcase and [shared controls](../../frontend/src/shared/ui) first. Compose existing controls with semantic HTML. Keep business-specific composition in the feature. The [sample form](../../frontend/src/app/routes/sample-form.tsx) shows React Hook Form registration and Zod field errors.
2. If a control falls short, prefer a compatible prop or variant. For a distinct reusable interaction, add a small primitive in `shared/ui`. Start with native controls such as `dialog`. Explain the missing behavior and any new dependency in review.
3. Style with CSS Modules and [shared tokens](../../frontend/src/shared/styles/tokens.css). Test names, keyboard use, focus, error descriptions and both themes at narrow widths. Add a representative example for new controls. Run `pnpm check:target frontend`. The axe test checks rendered markup in jsdom. Check contrast and screen reader behavior in a browser.

## Data and access

- Call `api(operation, { params, query, body }, signal)` from `#shared/api/client.ts` with an exported `@starter/contracts` operation. Pass the query or loader signal. Use scalar path segments, scalar or repeated query values and JSON bodies. The client validates both directions, limits requests to same-origin versioned routes, rejects redirects and times out after 10 seconds. Use the safe error message and request ID when available.
- Put server data in TanStack Query. Include filters and page in the query key. Use bounded server pages with the same page size as `Pagination` (default 20, first page 1). Invalidate affected keys on successful writes. Keep transient UI state local.
- Reads stay fresh for 30 seconds by default and unused entries expire after five minutes. Status probes opt out of freshness. Only transient GET failures get one retry. Mutations have no retries. A timeout does not establish whether a write completed.
- For a future server session, configure the exported client once with synchronous `authHeaders` for the agreed CSRF header and `onUnauthorized` for session expiry. Clear private query data on identity changes. Use `requireAccess(check)` as a route loader. Only an explicit grant passes. Each protected loader and API operation must enforce its own access because nested loaders can run concurrently. No identity provider is wired.
- Use `pnpm measure:frontend` to compare compressed entry and initial-route JavaScript after significant changes. The measurement follows static imports from Vite’s manifest and excludes fonts, CSS and other routes. Update the initial path in the measurement script when replacing the showcase.
