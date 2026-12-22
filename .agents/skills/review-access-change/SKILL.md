---
name: review-access-change
description: Review changes to operation visibility, authorization, or session identity across the API and browser cache.
---

Start from the affected operation or session transition. Identify who gains or loses access to which records or fields. If the intended grant is unclear, preserve the existing restriction and flag the decision.

- Follow the operation ID through its caller, Express registration and policy. Check that the resource selected by the service matches the resource authorized. Include alternate entry points that reach the same data.
- Pick the closest denied case to the allowed one, such as a second principal requesting the same record. Test both against the API with synthetic data. For a denied write, verify that state stayed unchanged.
- When identity can change in the browser, follow cached data and in-flight requests through sign-out or account switching. Check that a late response cannot expose the previous identity’s data.

Report changed grants, evidence and any unresolved exposure. Skip branches the change cannot affect.
