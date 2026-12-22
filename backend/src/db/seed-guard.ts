export function localSeedUrl(env: NodeJS.ProcessEnv) {
  const url = env.DATABASE_URL;
  if (
    env.APP_ENV !== 'development' ||
    (env.NODE_ENV && env.NODE_ENV !== 'development') ||
    !url ||
    !/^postgresql:\/\/starter:[A-Za-z0-9._~%-]+@127\.0\.0\.1:\d+\/starter$/.test(url)
  ) {
    throw new Error(
      'Seeding requires explicit development mode and a dedicated local starter URL.',
    );
  }
  return url;
}
