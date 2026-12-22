import { spawnSync } from 'node:child_process';

const targets = new Map([
  ['frontend', 'frontend'],
  ['backend', 'backend'],
  ['contracts', 'packages/contracts'],
]);

const [target, ...rest] = process.argv.slice(2);
const directory = target && targets.get(target);
if (!directory || rest.length) {
  console.error('Usage: pnpm check:target <frontend|backend|contracts>');
  process.exit(1);
}

function run(...args: string[]) {
  const pnpm = process.env.npm_execpath;
  if (!pnpm) throw new Error('Run through pnpm check:target');
  const script = /\.[cm]?js$/.test(pnpm);
  const result = spawnSync(script ? process.execPath : pnpm, script ? [pnpm, ...args] : args, {
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run('run', 'check:architecture');
run('exec', 'prettier', '--check', directory);
run('run', 'build:contracts');
run('exec', 'eslint', directory, '--max-warnings', '0');
run('--filter', '@starter/' + target, 'run', 'typecheck');
run('exec', 'vitest', 'run', directory + '/src/');
