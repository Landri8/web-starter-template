const url = process.env.TEST_DATABASE_URL;
if (
  process.env.APP_ENV !== 'test' ||
  !url ||
  !/^postgresql:\/\/tester:[a-f0-9]{48}@127\.0\.0\.1:\d+\/starter_test$/.test(url)
) {
  throw new Error('Use pnpm test:integration for an isolated PostgreSQL database.');
}

export const testDatabaseUrl = url;
