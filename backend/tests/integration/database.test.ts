import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDatabase } from '#db/client';

import { testDatabaseUrl as url } from './target.ts';

await test('migrations and parameterized transactions on a dedicated PostgreSQL database', async (t) => {
  const db = createDatabase(url, 1, () => assert.fail('Unexpected connection failure'));
  t.after(async () => db.close());
  assert.equal(await db.ping(), true);
  const [state] = await db.client.$queryRaw<{ name: string; secure: boolean }[]>`
    SELECT current_database() AS name, NOT EXISTS (
      SELECT 1 FROM pg_namespace n, aclexplode(n.nspacl) a
      WHERE n.nspname='public' AND a.grantee=0 AND a.privilege_type='CREATE'
    ) AS secure`;
  assert.deepEqual(state, { name: 'starter_test', secure: true });
  const [migration] = await db.client.$queryRaw<{ applied: boolean }[]>`
    SELECT EXISTS (SELECT 1 FROM "_prisma_migrations" WHERE finished_at IS NOT NULL) AS applied`;
  assert.equal(migration?.applied, true);
  await db.client.$executeRaw`CREATE TEMP TABLE checks (value text NOT NULL UNIQUE)`;
  const value = "O'Reilly";
  await db.transaction(async (tx) => tx.$executeRaw`INSERT INTO checks VALUES (${value})`);
  await assert.rejects(
    db.transaction(async (tx) => {
      await tx.$executeRaw`INSERT INTO checks VALUES ('rollback')`;
      throw new Error('cancel');
    }),
    /cancel/,
  );
  await assert.rejects(
    db.transaction(async (tx) => tx.$executeRaw`INSERT INTO checks VALUES (${value})`),
  );
  const rows = await db.client.$queryRaw`SELECT value FROM checks`;
  assert.deepEqual(rows, [{ value }]);
});
