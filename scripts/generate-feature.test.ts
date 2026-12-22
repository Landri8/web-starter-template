import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { generateFeature } from './generate-feature.ts';
import { members } from './structure.ts';

let root: string;
const ui = 'frontend/src/features/stock-items/index.tsx';
const server = 'backend/src/modules/stock-items/index.ts';
const contract = 'packages/contracts/src/stock-items/index.ts';
const full = ['stock-items', '--scope', 'fullstack', '--contracts'];

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'starter-generator-'));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function workspace() {
  for (const member of members) mkdirSync(join(root, member, 'src'), { recursive: true });
  for (const path of [
    'package.json',
    'tsconfig.base.json',
    'pnpm-workspace.yaml',
    ...members.flatMap((member) =>
      ['package.json', 'tsconfig.json'].map((file) => member + '/' + file),
    ),
    'packages/contracts/src/common/http.ts',
  ]) {
    const dest = join(root, path);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(path, dest);
  }
  const shared = join(root, 'frontend/src/shared/ui');
  mkdirSync(shared, { recursive: true });
  writeFileSync(join(shared, 'feedback.tsx'), 'export function EmptyState() { return null; }');
}

function snapshot() {
  return readdirSync(root, { recursive: true, encoding: 'utf8' }).sort();
}

it.each([
  { scope: 'frontend', expected: [ui] },
  { scope: 'backend', expected: [server] },
  { scope: 'contracts', expected: [contract] },
  { scope: 'fullstack', expected: [ui, server] },
  { scope: 'fullstack', extra: true, expected: [ui, server, contract] },
])(
  'generates only the selected entry points for $scope ($expected)',
  async ({ scope, extra, expected }) => {
    workspace();
    const before = snapshot();
    const args = ['stock-items', '--scope', scope, ...(extra ? ['--contracts'] : [])];
    const lines = await generateFeature(root, args);
    expect(lines).toEqual(expected.map((path) => 'Created ' + path));
    const files = snapshot().filter((path) => !before.includes(path) && /\.tsx?$/.test(path));
    expect(files.sort()).toEqual(expected.map((path) => join(path)).sort());
    for (const path of expected) {
      const text = readFileSync(join(root, path), 'utf8');
      expect(text).toContain(
        path === ui
          ? 'StockItemsPage'
          : path === server
            ? 'stockItemsRouter'
            : 'stockItemsOperations',
      );
    }
    const result = spawnSync(process.execPath, [resolve('scripts/check-architecture.ts')], {
      cwd: root,
      encoding: 'utf8',
    });
    expect(result.status, result.stderr).toBe(0);
    await expect(generateFeature(root, args)).rejects.toThrow('already exists');
  },
);

it('reports the same plan without creating directories, files or changing manifests', async () => {
  workspace();
  const before = snapshot();
  const manifest = join(root, 'packages/contracts/package.json');
  const preview = await generateFeature(root, [...full, '--dry-run']);
  expect(snapshot()).toEqual(before);
  expect(preview).toEqual([ui, server, contract].map((path) => 'Would create ' + path));
  await generateFeature(root, full);
  expect(readFileSync(manifest, 'utf8')).toBe(
    readFileSync('packages/contracts/package.json', 'utf8'),
  );
});

it.each([
  '',
  'A',
  'two words',
  'a_b',
  '0bad',
  'not--valid',
  '-dash',
  'dash-',
  'a'.repeat(49),
  'aux',
  'com1',
  'nul',
  'frontend',
  'modules',
  'apps',
  'src',
  '..',
  '../escape',
  'foo/bar',
  '..\\escape',
  'C:\\temp',
  '/tmp/x',
  '%2e%2e',
  'a\0b',
  'a\n',
])('rejects invalid or reserved name %j', async (name) => {
  await expect(generateFeature(root, [name, '--scope', 'frontend'])).rejects.toThrow(
    /name|option/i,
  );
  expect(snapshot()).toEqual([]);
});

it.each([
  ['inventory'],
  ['inventory', '--scope', '../backend'],
  ['inventory', '--scope', 'apps'],
  ['inventory', '--scope', 'frontend', '--output', 'apps/web'],
  ['inventory', '--scope', 'backend', '--scope', 'frontend'],
  ['inventory', '--scope', 'frontend', 'auth'],
])('rejects unsupported arguments %j', async (...args) => {
  await expect(generateFeature(root, args)).rejects.toThrow(/name|scope|option|argument/i);
  expect(snapshot()).toEqual([]);
});

it('preflights every target before writing, including case collisions and dry runs', async () => {
  workspace();
  const existing = join(root, 'packages/contracts/src/Stock-Items.contract.ts');
  writeFileSync(existing, 'preserve');
  const before = snapshot();
  for (const args of [full, [...full, '--dry-run']])
    await expect(generateFeature(root, args)).rejects.toThrow('already exists');
  expect(snapshot()).toEqual(before);
  expect(readFileSync(existing, 'utf8')).toBe('preserve');
  await expect(generateFeature(root, ['health', '--scope', 'contracts'])).rejects.toThrow(
    'already exported',
  );
});

it('refuses symlink or junction destinations without generating earlier scopes', async () => {
  workspace();
  const outside = join(root, 'other');
  mkdirSync(outside);
  symlinkSync(outside, join(root, 'backend/src/modules'), 'junction');
  await expect(generateFeature(root, full)).rejects.toThrow('real source directory');
  expect(readdirSync(outside)).toEqual([]);
  expect(existsSync(join(root, ui))).toBe(false);
});

it('never overwrites implementation files', async () => {
  workspace();
  await generateFeature(root, full);
  writeFileSync(join(root, ui), 'preserve');
  await expect(generateFeature(root, full)).rejects.toThrow('already exists');
  expect(readFileSync(join(root, ui), 'utf8')).toBe('preserve');
});

it('exits nonzero with guidance for an unauthorized CLI destination', () => {
  const result = spawnSync(
    process.execPath,
    [resolve('scripts/generate-feature.ts'), ...full, '--dry-run', '--dest', 'apps/api'],
    { cwd: root, encoding: 'utf8' },
  );
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('pnpm generate:feature');
});
