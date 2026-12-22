import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const mode = process.argv[2] ?? 'integration';
if (!['integration', 'e2e', 'all', 'measure'].includes(mode) || process.argv.length > 3)
  throw new Error('Expected integration, e2e, all or measure.');
const password = randomBytes(24).toString('hex');
async function availablePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a TCP port.');
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  return address.port;
}

function run(command: string, url: string) {
  const pnpm = process.env.npm_execpath;
  if (!pnpm) throw new Error('Use pnpm test:integration from the repository root.');
  const script = /\.[cm]?js$/.test(pnpm);
  const args = ['--filter', '@starter/backend', 'run', command];
  execFileSync(script ? process.execPath : pnpm, script ? [pnpm, ...args] : args, {
    stdio: 'inherit',
    env: {
      ...process.env,
      APP_ENV: 'test',
      NODE_ENV: 'test',
      DATABASE_URL: url,
      MIGRATION_DATABASE_URL: url,
      TEST_DATABASE_URL: url,
    },
  });
}

// Create a private cluster for this invocation, independent of any configured database.
const port = String(await availablePort());
const temp = mkdtempSync(join(tmpdir(), 'starter-postgres-'));
const cluster = join(temp, 'data');
const passwordFile = join(temp, 'password');
let started = false;
try {
  writeFileSync(passwordFile, password + '\n', { mode: 0o600 });
  execFileSync(
    'initdb',
    [
      '-D',
      cluster,
      '-U',
      'tester',
      '--auth=scram-sha-256',
      '--pwfile',
      passwordFile,
      '--no-locale',
      '--encoding=UTF8',
    ],
    { stdio: 'inherit' },
  );
  rmSync(passwordFile);
  execFileSync(
    'pg_ctl',
    [
      '-D',
      cluster,
      '-l',
      join(temp, 'postgres.log'),
      '-w',
      'start',
      '-o',
      `-h 127.0.0.1 -p ${port} -c unix_socket_directories=''`,
    ],
    { stdio: 'inherit' },
  );
  started = true;
  execFileSync('createdb', ['-h', '127.0.0.1', '-p', port, '-U', 'tester', 'starter_test'], {
    env: { PATH: process.env.PATH, PGPASSWORD: password },
    stdio: 'inherit',
  });
  const url = 'postgresql://tester:' + password + '@127.0.0.1:' + port + '/starter_test';
  run('db:deploy', url);
  run('db:deploy', url);
  run('db:status', url);
  run('db:diff', url);
  if (mode === 'integration' || mode === 'all') run('test:database', url);
  if (mode === 'e2e' || mode === 'all' || mode === 'measure') run('test:e2e', url);
  if (mode === 'measure') run('test:performance', url);
} finally {
  if (started)
    execFileSync('pg_ctl', ['-D', cluster, '-m', 'fast', '-w', 'stop'], { stdio: 'inherit' });
  rmSync(temp, { recursive: true, force: true });
}
