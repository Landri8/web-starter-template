import { execFileSync } from 'node:child_process';
import { copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { runOffline } from './offline-tool.ts';

const git = (...args: string[]) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
const temp = mkdtempSync(join(tmpdir(), 'starter-secrets-'));
const source = join(temp, 'input');
const results = join(temp, 'results');

function snapshot() {
  const files = git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0');
  let count = 0;
  for (const path of files) {
    if (!path || !lstatSync(path, { throwIfNoEntry: false })?.isFile()) continue;
    const output = join(source, 'tree', path);
    mkdirSync(dirname(output), { recursive: true });
    copyFileSync(path, output);
    count++;
  }
  if (!count) throw new Error('No project files found. Run from the repository root.');
  process.stdout.write('Secret scan candidate files: ' + count + '\n');
}

function scan(mode: 'git' | 'dir', target: string) {
  const report = mode + '.json';
  const result = runOffline(
    'gitleaks',
    [
      mode,
      join(source, target),
      ...(mode === 'git' ? ['--log-opts=HEAD'] : []),
      '--redact=100',
      '--no-banner',
      '--ignore-gitleaks-allow',
      '--exit-code=9',
      '--report-format=json',
      '--report-path=' + join(results, report),
    ],
    temp,
    results,
  );
  if (result.error) throw result.error;
  if (result.status !== 0 && result.status !== 9)
    throw new Error('Gitleaks failed. Check the scanner output.');
  if (result.status === 9) {
    const findings = JSON.parse(readFileSync(join(results, report), 'utf8')) as {
      File: string;
      StartLine: number;
      RuleID: string;
      Commit?: string;
    }[];
    for (const finding of findings)
      console.error(
        '[secret/' +
          finding.RuleID +
          '] ' +
          finding.File +
          ':' +
          finding.StartLine +
          ' ' +
          (finding.Commit?.slice(0, 12) ?? '') +
          ' — Remove the value and rotate any real credential.',
      );
    process.exitCode = 1;
  }
}

try {
  if (git('rev-parse', '--is-shallow-repository').trim() !== 'false')
    throw new Error('Fetch complete Git history before scanning secrets.');
  mkdirSync(results);
  snapshot();
  git(
    'clone',
    '--quiet',
    '--no-hardlinks',
    '--no-checkout',
    '--no-tags',
    '.',
    join(source, 'history'),
  );
  scan('dir', 'tree');
  scan('git', 'history');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
