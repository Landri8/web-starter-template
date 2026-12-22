import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { checkDependencies } from './dependencies.ts';
import { checkStructure, members, walk, type Report } from './structure.ts';

let root: string;
function put(path: string, body = 'export {};') {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, body);
}

const frontend = 'frontend/src/features/orders/';
const backend = 'backend/src/modules/orders/';
const contracts = 'packages/contracts/src/common/health.ts';
const fixtures: Record<string, string> = {
  'frontend/src/app/main.tsx':
    "import '#features/orders/index.ts'; import '@starter/contracts/health';",
  'frontend/src/shared/lib/parse.ts': 'export const value = 1;',
  [frontend + 'index.ts']: "export * from './details.ts';",
  [frontend + 'details.ts']: "import '#shared/lib/parse.ts';",
  'frontend/src/features/cart/index.ts': 'export {};',
  'backend/src/app/server.ts':
    "import '#modules/orders/index'; import '@starter/contracts/health';",
  'backend/src/db/client.ts': 'export {};',
  'backend/src/core/http/request.ts': 'export {};',
  [backend + 'index.ts']: "export * from './orders.controller.js';",
  [backend + 'orders.controller.ts']:
    "import './orders.service.js'; import type { Request } from 'express';",
  [backend + 'orders.service.ts']: "import './orders.repository.js';",
  [backend + 'orders.repository.ts']: "import '#db/client';",
  [contracts]: "import { z } from 'zod';",
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'starter-validation-'));
  for (const path of [
    'package.json',
    'pnpm-workspace.yaml',
    'tsconfig.base.json',
    ...members.flatMap((dir) => [dir + '/package.json', dir + '/tsconfig.json']),
  ]) {
    put(path, readFileSync(path, 'utf8'));
  }
  for (const [path, text] of Object.entries(fixtures)) put(path, text);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function issues() {
  const errors: string[] = [];
  const report: Report = (rule, path, fix) => errors.push('[' + rule + '] ' + path + ' ' + fix);
  const entries = walk(root, report);
  checkStructure(root, entries, report);
  checkDependencies(
    root,
    entries.filter((item) => !item.directory).map((item) => item.path),
    report,
  );
  return errors.join('\n');
}

function execute(script: string, ...args: string[]) {
  return spawnSync(process.execPath, [resolve('scripts', script + '.ts'), ...args], {
    cwd: root,
    encoding: 'utf8',
  });
}

it('accepts public APIs, TS aliases, ESM .js substitution and generated outputs', () => {
  for (const file of [
    'frontend/dist/package.json',
    'node_modules/third-party/package.json',
    'backend/src/db/generated/client.ts',
    '.deploy/backend/package.json',
    'frontend/coverage/report.js',
    '.vscode/settings.json',
    'backend/src/db/migrations/20260101000000_add_orders/migration.sql',
  ])
    put(file);
  expect(issues()).toBe('');
  expect(execute('check-architecture').status).toBe(0);
});

it.each([
  ['frontend/src/shared/lib/Bad_Name.ts', 'structure/naming'],
  [frontend + 'BadFolder/index.ts', 'structure/naming'],
  ['unapproved/readme.md', 'structure/root'],
  ['apps/auth/package.json', 'structure/application'],
  ['apps/web/index.ts', 'structure/application'],
  ['apps/api/index.ts', 'structure/application'],
  ['auth/index.ts', 'structure/root'],
  ['packages/tools/index.ts', 'structure/boundary'],
  ['scripts/nested/package.json', 'workspace/nested'],
  ['frontend/src/shared/lib/dist/package.json', 'workspace/nested'],
  ['frontend/src/shared/features/cart/index.ts', 'structure/placement'],
  ['frontend/src/app/orders/index.ts', 'structure/boundary'],
  ['backend/src/features/cart/index.ts', 'structure/placement'],
  ['backend/src/core/orders/index.ts', 'structure/boundary'],
  ['backend/src/core/auth/orders.controller.ts', 'structure/module'],
  ['frontend/src/shared/ui/orders.page.tsx', 'structure/feature'],
  ['frontend/src/shared/api/cart.contract.ts', 'structure/contract'],
  ['packages/contracts/src/modules/cart/index.ts', 'structure/placement'],
  ['frontend/src/features/order.ts', 'structure/domain'],
  ['frontend/src/auth.ts', 'structure/source'],
])('rejects %s', (path, rule) => {
  put(path);
  expect(issues()).toContain('[' + rule + ']');
});

it('rejects globs and renamed packages even if their directories have not changed', () => {
  put('pnpm-workspace.yaml', 'packages: [frontend, backend, "packages/*"]');
  put('frontend/package.json', '{"name":"@starter/admin"}');
  const result = execute('check-architecture', 'structure');
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('[workspace/members] pnpm-workspace.yaml');
  expect(result.stderr).toContain('[workspace/identity] frontend/package.json');
});

it.each([
  [frontend + 'details.ts', "export * from '../../../../backend/src/db/client.ts'"],
  [backend + 'orders.controller.ts', "import('../../../../frontend/src/app/main.tsx')"],
  [frontend + 'details.ts', "import '@starter/backend'"],
  [backend + 'orders.service.ts', "export * from '@starter/frontend/src/app'"],
  [frontend + 'details.ts', "import '@starter/contracts/src/common/health'"],
  [frontend + 'details.ts', "import '../../../../packages/contracts/src/common/health.ts'"],
  [contracts, "import type { Request } from 'express'"],
  [contracts, "import 'node:fs'"],
  [contracts, "import 'react'"],
  [contracts, "import '../../../../frontend/src/features/orders/details.ts'"],
  ['frontend/src/shared/lib/parse.ts', "export * from '#features/cart/index.ts'"],
  ['frontend/src/app/main.tsx', "import '#features/orders/details.ts'"],
  [frontend + 'details.ts', "import('#features/cart/index.ts')"],
  [frontend + 'details.ts', "import '#app/main.tsx'"],
  ['backend/src/app/server.ts', "import '#modules/orders/orders.service'"],
  ['backend/src/core/http/request.ts', "export * from '#modules/orders/index'"],
  [backend + 'orders.controller.ts', "import '#db/client'"],
  [backend + 'orders.controller.ts', "import '@prisma/client'"],
  [backend + 'orders.controller.ts', "import './orders.repository.js'"],
  [backend + 'orders.repository.ts', "type Request = import('express').Request"],
  [backend + 'orders.repository.ts', "import '#core/http/request'"],
  [backend + 'orders.repository.ts', "import './orders.controller.js'"],
  [backend + 'orders.repository.ts', "const http = require('node:http')"],
])('rejects %s depending on %s', (path, text) => {
  put(path, text);
  expect(issues()).toMatch(/\[imports\/(boundary|persistence)\]/);
});

it('traces HTTP types through a re-export in a helper', () => {
  put(backend + 'helper.ts', "export type { Request } from 'express'");
  put(backend + 'orders.repository.ts', "import type { Request } from './helper.js'");
  expect(issues()).toContain('[imports/persistence] ' + backend + 'orders.repository.ts');
});

it('rejects computed dynamic paths and unresolved aliases', () => {
  put(frontend + 'details.ts', "import(path); import '#shared/lib/missing.ts'");
  expect(issues()).toContain('[imports/dynamic]');
  expect(issues()).toContain('[imports/unresolved]');
});

it('fails the CLI with both cycle members and remediation', () => {
  put(frontend + 'details.ts', "import('#features/orders/index.ts')");
  const result = execute('check-architecture', 'dependencies');
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('[imports/cycle]');
  expect(result.stderr).toContain(frontend + 'details.ts');
  expect(result.stderr).toContain(frontend + 'index.ts');
  expect(result.stderr).toContain('Break the dependency cycle');
});

it('blocks substantial duplicate implementations with both paths', () => {
  const block = Array.from(
    { length: 30 },
    (_, i) => 'export const entry' + i + ' = ' + i + ';',
  ).join('\n');
  put('scripts/example.ts', block);
  put(frontend + 'copy.ts', block);
  const result = execute('check-duplicates');
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('[quality/duplicates]');
  expect(result.stdout).toContain('example.ts');
  expect(result.stdout).toContain('copy.ts');
});

it('rejects a repository barrel used to bypass a service', () => {
  put(backend + 'barrel.ts', "export * from './orders.repository.js'");
  put(backend + 'orders.controller.ts', "import './barrel.js'");
  expect(issues()).toContain('[imports/persistence] ' + backend + 'orders.controller.ts');
});

it.each(['index.ts', 'orders.routes.ts'])(
  'keeps module HTTP entry %s behind the service boundary',
  (entry) => {
    put(backend + entry, "import './orders.repository.js'");
    expect(issues()).toContain('[imports/persistence] ' + backend + entry);
  },
);

it('detects self imports and type-only cycles', () => {
  put(frontend + 'self.ts', "import './self.ts'");
  put(backend + 'a.ts', "import type { B } from './b.js'");
  put(backend + 'b.ts', "export type { A } from './a.js'");
  const result = issues();
  expect(result).toContain('[imports/cycle] ' + frontend + 'self.ts');
  expect(result).toContain('[imports/cycle] ' + backend + 'a.ts');
});

it('does not allow direct public or private cross-module calls', () => {
  put('backend/src/modules/cart/index.ts', 'export {};');
  put(backend + 'orders.service.ts', "import '#modules/cart/index'");
  expect(issues()).toContain('[imports/boundary] ' + backend + 'orders.service.ts');
});

it('requires explicit edges instead of unchecked Vite glob imports', () => {
  put(frontend + 'details.ts', "import.meta.glob('../*/index.ts')");
  expect(issues()).toContain('[imports/dynamic]');
});

it('flags protected edits, deletions and untracked security rules but allows ordinary changes', () => {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root });
  git('init', '-q');
  git('add', '.');
  const base = git('write-tree').toString().trim();
  put(frontend + 'other.ts');
  expect(execute('review-protected', base).status).toBe(0);
  const protectedChanges = [
    'ARCHITECTURE.md',
    'SECURITY.md',
    'AGENTS.md',
    'CLAUDE.md',
    '.agents/skills/example/SKILL.md',
    '.claude/skills/example/SKILL.md',
    'backend/src/db/migrations/20261201_change/migration.sql',
    'backend/src/db/seed-guard.ts',
    'backend/src/app/create-app.ts',
    'backend/src/core/errors/problem.ts',
    'backend/src/modules/orders/index.ts',
    'backend/src/modules/orders/orders.routes.ts',
    'backend/src/modules/orders/orders.controller.ts',
    'backend/src/modules/orders/view.policy.ts',
    '.github/workflows/quality.yml',
  ];
  for (const path of protectedChanges) put(path, 'review');
  put('scripts/validator.ts');
  put('backend/src/core/security/policy.ts');
  put('pnpm-workspace.yaml', 'packages: ["*"]');
  rmSync(join(root, 'backend/tsconfig.json'));
  const result = execute('review-protected', base);
  expect(result.status).toBe(1);
  for (const path of [
    ...protectedChanges,
    'scripts/validator.ts',
    'backend/src/core/security/policy.ts',
    'pnpm-workspace.yaml',
    'backend/tsconfig.json',
  ]) {
    expect(result.stderr).toContain('[review/protected] ' + path);
  }
});

it('requires the approved runtime link and rejects disguised local dependencies', () => {
  put(
    'frontend/package.json',
    JSON.stringify({
      name: '@starter/frontend',
      dependencies: { '@starter/contracts': 'latest', alternate: 'link:../backend' },
    }),
  );
  const errors = issues();
  expect(errors).toContain('[workspace/contracts] frontend/package.json');
  expect(errors).toContain('Remove alternate');
});

it('detects inherited strictness being turned off in a project override', () => {
  put(
    'backend/tsconfig.json',
    JSON.stringify({
      extends: '../tsconfig.base.json',
      compilerOptions: { strictNullChecks: false },
    }),
  );
  expect(issues()).toContain('[typescript/strict] backend/tsconfig.json');
});
