import { execFileSync } from 'node:child_process';

// Run this script from a trusted checkout when reviewing changes to the gate itself.
const [base, ...extra] = process.argv.slice(2);
if (!base || extra.length || base.startsWith('-')) {
  console.error('[review/base] Supply a trusted Git base, e.g. pnpm review:protected origin/main.');
  process.exit(2);
}
const protectedPaths = [
  'scripts/',
  '.github/',
  '.agents/',
  'AGENTS.md',
  'ARCHITECTURE.md',
  'CLAUDE.md',
  '.claude/skills/',
  'docs/architecture/',
  'docs/decisions/',
  'pnpm-workspace.yaml',
  'pnpm-lock.yaml',
  '.npmrc',
  '.gitignore',
  '.gitattributes',
  '.prettierignore',
  '.prettierrc',
  '.jscpd.json',
  'compose.yaml',
  'SECURITY.md',
  'CONTRIBUTING.md',
  '.gitleaksignore',
  'backend/src/app/',
  'backend/src/db/',
  'backend/src/core/',
  'backend/tests/',
  'packages/contracts/src/',
  'frontend/src/shared/config/',
  'frontend/src/shared/api/client.ts',
  'frontend/src/app/providers/query.ts',
  'frontend/src/app/routes/access.ts',
];
const moduleEntry = /^backend\/src\/modules\/[^/]+\/(?:index|.+\.(?:controller|routes))\.ts$/;
const protectedFile =
  /(^|\/)(?:package\.json|tsconfig(?:\.[\w-]+)?\.json|(?:eslint|vite|vitest|playwright)\.config\.[cm]?[jt]s|\.env\.example|[^/]+\.policy\.ts|Dockerfile|\.gitleaks\.toml)$/;
function git(...args: string[]) {
  return execFileSync('git', args, { encoding: 'utf8' }).split('\0').filter(Boolean);
}
const changes = new Set([
  ...git('diff', '--name-only', '--no-renames', '-z', base, '--'),
  ...git('ls-files', '--others', '--exclude-standard', '-z'),
]);
for (const path of [...changes].sort()) {
  if (
    protectedFile.test(path) ||
    moduleEntry.test(path) ||
    protectedPaths.some((item) => (item.endsWith('/') ? path.startsWith(item) : path === item))
  ) {
    console.error(
      '[review/protected] ' +
        path +
        ' — Obtain independent engineering approval for this change before merging.',
    );
    process.exitCode = 1;
  }
}
