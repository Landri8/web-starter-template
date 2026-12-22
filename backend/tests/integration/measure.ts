import assert from 'node:assert/strict';
import { operations } from '@starter/contracts/health';
import { createDatabase } from '#db/client';
import { startSite } from './site.ts';
import { testDatabaseUrl } from './target.ts';

type Probe = (typeof operations)[keyof typeof operations];
async function request(origin: string, probe: Probe) {
  const start = performance.now();
  const response = await fetch(origin + probe.path, {
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(response.status, 200);
  probe.response.parse(await response.json());
  return performance.now() - start;
}

async function sample(origin: string, probe: Probe, concurrency: number) {
  const samples: number[] = [];
  const start = performance.now();
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      for (let i = 0; i < 24 / concurrency; i++) samples.push(await request(origin, probe));
    }),
  );
  const elapsed = performance.now() - start;
  samples.sort((a, b) => a - b);
  assert.equal(samples.length, 24);
  const percentile = (fraction: number) =>
    samples[Math.ceil(samples.length * fraction) - 1]?.toFixed(2);
  process.stdout.write(
    `${probe.operationId} n=24 concurrency=${concurrency} p50=${percentile(0.5)}ms p95=${percentile(0.95)}ms ${(24000 / elapsed).toFixed(1)} req/s\n`,
  );
}

type Explain = {
  'QUERY PLAN': {
    'Execution Time': number;
    Plan: { 'Actual Rows': number; Plans: { 'Actual Rows': number; 'Node Type': string }[] };
  }[];
}[];

async function measurePagination() {
  const db = createDatabase(testDatabaseUrl, 1, () => {
    throw new Error('Database unavailable');
  });
  try {
    await db.transaction(async (tx) => {
      await tx.$executeRaw`CREATE TEMP TABLE page_sample (id integer PRIMARY KEY) ON COMMIT DROP`;
      await tx.$executeRaw`INSERT INTO page_sample SELECT generate_series(1,10000)`;
      await tx.$executeRaw`ANALYZE page_sample`;
      const after = 9000;
      const size = 20;
      const offset =
        await tx.$queryRaw<Explain>`EXPLAIN (ANALYZE, FORMAT JSON) SELECT id FROM page_sample ORDER BY id LIMIT ${size} OFFSET ${after}`;
      const keyset =
        await tx.$queryRaw<Explain>`EXPLAIN (ANALYZE, FORMAT JSON) SELECT id FROM page_sample WHERE id > ${after} ORDER BY id LIMIT ${size}`;
      for (const [label, result] of Object.entries({ offset, keyset })) {
        const plan = result[0]?.['QUERY PLAN'][0];
        const input = plan?.Plan.Plans[0];
        assert.ok(plan && input);
        assert.equal(plan.Plan['Actual Rows'], size);
        process.stdout.write(
          `${label} ${input['Node Type']}: ${input['Actual Rows']} rows fed to LIMIT, ${size} returned, ${plan['Execution Time']}ms\n`,
        );
      }
    });
  } finally {
    await db.close();
  }
}

const site = await startSite();
try {
  for (const probe of [operations.health, operations.readiness]) {
    await request(site.origin, probe);
    await sample(site.origin, probe, 1);
    await sample(site.origin, probe, 4);
  }
} finally {
  await site.close();
}
await measurePagination();
