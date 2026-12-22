import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';

// Keep native merge tools offline and limit file writes to their private output directory.
export function runOffline(
  tool: string,
  args: string[],
  cwd: string,
  output?: string,
  input?: Buffer,
) {
  const options = {
    cwd,
    env: { PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
    input,
    stdio: ['pipe', 'inherit', 'inherit'] as ['pipe', 'inherit', 'inherit'],
  };
  const writable = output && realpathSync(output);
  if (process.platform === 'darwin') {
    const profile = [
      '(version 1)(allow default)(deny network*)(deny file-write*)',
      '(allow file-write* (literal "/dev/null"))',
      writable ? '(allow file-write* (subpath (param "OUTPUT")))' : '',
    ].join('\n');
    return spawnSync(
      'sandbox-exec',
      [...(writable ? ['-D', 'OUTPUT=' + writable] : []), '-p', profile, tool, ...args],
      options,
    );
  }
  if (process.platform !== 'linux') throw new Error('Run merge tools on macOS or Linux.');
  return spawnSync(
    'bwrap',
    [
      '--die-with-parent',
      '--unshare-net',
      '--ro-bind',
      '/',
      '/',
      '--dev',
      '/dev',
      ...(writable ? ['--bind', writable, writable] : []),
      '--',
      tool,
      ...args,
    ],
    options,
  );
}
