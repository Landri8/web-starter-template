import { createDatabase } from './client.ts';
import { localSeedUrl } from './seed-guard.ts';

const db = createDatabase(localSeedUrl(process.env), 1, () =>
  process.stderr.write('Seed connection failed.\n'),
);
try {
  await db.transaction(async (tx) => {
    const [identity] = await tx.$queryRaw<
      { name: string; owner: string }[]
    >`SELECT current_database() AS name,current_user AS owner`;
    if (identity?.name !== 'starter' || identity.owner !== 'starter')
      throw new Error('Unexpected seed target.');
  });
  process.stdout.write('Local seed target verified. No seed data configured.\n');
} catch {
  process.stderr.write('Local seed verification failed.\n');
  process.exitCode = 1;
} finally {
  await db.close();
}
