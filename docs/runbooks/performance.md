# Local performance measurements

Run `pnpm measure` after the [merge prerequisites](../../README.md#merge-checks). It builds production assets, measures compressed JavaScript, opens the UI in headless Chromium and exercises a temporary loopback API and PostgreSQL database. It never takes a target URL. Run `pnpm measure:frontend` for bundle size alone.

## Initial sample

One local macOS arm64 run used Node 24.14, Playwright 1.66.0 and PostgreSQL 18 in Docker. Entry JavaScript was 131.6 KiB gzip and the initial route including entry was 148.7 KiB. First contentful paint was 88 ms in a fresh browser context. This browser timing measures the first visible content. It does not establish when the entire page is interactive.

After one warm-up per endpoint, the client measures 24 sequential or concurrent requests per row, including response reading and contract parsing. Latency is nearest-rank wall time in milliseconds. Throughput is completed requests per second.

| Probe                   | Concurrent requests | Median |  p95 | Requests/s |
| ----------------------- | ------------------: | -----: | ---: | ---------: |
| Health                  |                   1 |   0.28 | 0.74 |       2491 |
| Health                  |                   4 |   0.83 | 2.14 |       2905 |
| Readiness with database |                   1 |   0.70 | 0.94 |       1355 |
| Readiness with database |                   4 |   1.05 | 9.76 |       1559 |

The database sample creates and analyzes a 10,000-row temporary table inside a transaction. For 20 ordered integer IDs after 9,000, PostgreSQL fed 9,020 rows to the offset limit in 1.27 ms versus 20 rows for a keyset query in 0.01 ms. These are single EXPLAIN ANALYZE execution times with a synthetic primary key. The mobile browser test separately checks page contents and navigation limits.

## Investigate a change

Compare the base and candidate over repeated runs on the same host, runtime and cache conditions. Inspect changed route imports, paint timing, latency distribution and rows processed. Reproduce expensive queries against representative disposable data and examine plans, indexes and query counts. The small loopback workload excludes production ingress, user data, authentication and sustained contention. Set a regression budget only after representative repeated measurements and a service or user requirement justify it.
