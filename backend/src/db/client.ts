import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from './generated/client.ts';

export function createDatabase(url: string, poolSize: number, onConnectionError: () => void) {
  const adapter = new PrismaPg(
    {
      connectionString: url,
      max: poolSize,
      connectionTimeoutMillis: 3000,
      idleTimeoutMillis: 30000,
      statement_timeout: 5000,
      query_timeout: 6000,
      application_name: 'starter-api',
    },
    { onPoolError: onConnectionError, onConnectionError },
  );
  const client = new PrismaClient({
    adapter,
    errorFormat: 'minimal',
    transactionOptions: { maxWait: 3000, timeout: 8000 },
  });

  async function ping() {
    const result = await client.$queryRaw<{ ok: number }[]>`SELECT 1::int AS ok`;
    return result[0]?.ok === 1;
  }

  function transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
    return client.$transaction(work);
  }

  return { client, ping, transaction, close: () => client.$disconnect() };
}
