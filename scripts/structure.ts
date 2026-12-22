import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

export const members = ['frontend', 'backend', 'packages/contracts'] as const;
export type Member = (typeof members)[number];
export type Report = (rule: string, path: string, fix: string) => void;
const roots = new Set(['frontend', 'backend', 'packages', 'scripts', 'docs', '.github', '.agents']);
const manifests = new Map([
  ['package.json', 'web-starter-v2'],
  ...members.map((dir): [string, string] => [
    dir + '/package.json',
    '@starter/' + dir.split('/').at(-1),
  ]),
]);

// These paths are owned by the named tools. Do not skip arbitrary dot-directories or gitignored source.
const outputs = new Set([
  '.git',
  '.idea',
  '.vscode',
  '.codex',
  '.claude',
  '.gemini',
  '.pnpm-store',
  '.deploy/backend',
  '.cache',
  'coverage',
  'dist',
  'playwright-report',
  'test-results',
  'frontend/.vite',
  'frontend/playwright-report',
  'frontend/test-results',
  'backend/src/db/generated',
  ...members.flatMap((dir) => [dir + '/dist', dir + '/coverage', dir + '/.cache']),
]);

export function walk(root: string, report: Report) {
  const entries: { path: string; directory: boolean }[] = [];
  function visit(dir: string) {
    for (const item of readdirSync(join(root, dir), { withFileTypes: true })) {
      const path = dir ? dir + '/' + item.name : item.name;
      if (item.name === 'node_modules' || outputs.has(path)) continue;
      if (item.isSymbolicLink()) {
        report('structure/symlink', path, 'Use a real source path so validation can inspect it.');
        continue;
      }
      entries.push({ path, directory: item.isDirectory() });
      if (item.isDirectory()) visit(path);
    }
  }
  visit('');
  return entries;
}

function validateWorkspace(root: string, report: Report) {
  const workspace = 'pnpm-workspace.yaml';
  try {
    const config: unknown = parse(readFileSync(join(root, workspace), 'utf8'));
    const packages =
      config && typeof config === 'object' && 'packages' in config ? config.packages : null;
    if (
      !Array.isArray(packages) ||
      packages.length !== members.length ||
      !members.every((dir) => packages.includes(dir))
    ) {
      report(
        'workspace/members',
        workspace,
        'List exactly frontend, backend and packages/contracts without globs.',
      );
    }
  } catch {
    report(
      'workspace/config',
      workspace,
      'Restore a valid YAML workspace file with explicit members.',
    );
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function checkLinks(path: string, data: Record<string, unknown>, report: Report) {
  const app = path === 'frontend/package.json' || path === 'backend/package.json';
  const sections = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];
  for (const [section, values] of Object.entries(data)) {
    if (!sections.includes(section) || !isRecord(values)) continue;
    for (const [name, specifier] of Object.entries(values)) {
      if (
        app &&
        name === '@starter/contracts' &&
        section === 'dependencies' &&
        specifier === 'workspace:*'
      )
        continue;
      if (name.startsWith('@starter/') || /^(?:workspace:|link:|file:)/.test(String(specifier))) {
        report(
          'workspace/link',
          path,
          'Remove ' +
            name +
            '. Only application dependencies on @starter/contracts via workspace:* are approved.',
        );
      }
    }
  }
  if (app && !hasContracts(data)) {
    report(
      'workspace/contracts',
      path,
      'Declare @starter/contracts as a runtime dependency using workspace:*.',
    );
  }
}

function hasContracts(data: object) {
  if (!('dependencies' in data)) return false;
  const dependencies = data.dependencies;
  return (
    dependencies &&
    typeof dependencies === 'object' &&
    '@starter/contracts' in dependencies &&
    dependencies['@starter/contracts'] === 'workspace:*'
  );
}

function validatePackages(root: string, files: Set<string>, report: Report) {
  validateWorkspace(root, report);
  for (const [path, name] of manifests) {
    if (!files.has(path)) {
      report('workspace/missing', path, 'Restore the required manifest for ' + name);
      continue;
    }
    try {
      const data: unknown = JSON.parse(readFileSync(join(root, path), 'utf8'));
      if (!isRecord(data) || data.name !== name || 'workspaces' in data) {
        report(
          'workspace/identity',
          path,
          'Use package name ' + name + ' and define membership only in pnpm-workspace.yaml.',
        );
      } else {
        checkLinks(path, data, report);
      }
    } catch {
      report('workspace/manifest', path, 'Fix invalid package JSON.');
    }
  }
}

const areas = new Map([
  ['frontend/src/app', ['layouts', 'providers', 'routes']],
  ['frontend/src/shared', ['api', 'ui', 'hooks', 'config', 'styles', 'lib']],
  ['backend/src/app', ['middleware', 'routes', 'providers']],
  ['backend/src/core', ['auth', 'config', 'errors', 'http', 'logging', 'security']],
  ['backend/src/db', ['schema', 'migrations', 'generated']],
  ['frontend/src', ['app', 'features', 'shared']],
  ['backend/src', ['app', 'modules', 'core', 'db']],
  ['frontend', ['src', 'tests', 'public']],
  ['backend', ['src', 'tests']],
  ['packages', ['contracts']],
  ['packages/contracts', ['src', 'tests']],
  ['.deploy', ['backend']],
]);

const reserved = new Map([
  ['features', 'frontend/src/features'],
  ['modules', 'backend/src/modules'],
  ['contracts', 'packages/contracts'],
  ['frontend', 'frontend'],
  ['backend', 'backend'],
]);

function checkDirectory(path: string, parent: string, name: string, report: Report) {
  const allowed = areas.get(parent);
  if (!parent && !roots.has(name) && name !== '.deploy') {
    report(
      'structure/root',
      path,
      'Use frontend/, backend/, packages/contracts/, scripts/, docs/ or approved tool metadata. Move business code to features/ or modules/.',
    );
  }
  if (allowed && !allowed.includes(name)) {
    report(
      'structure/boundary',
      path,
      'Move content to ' + parent + ' under ' + allowed.join(', ') + '.',
    );
  }
  const owner = reserved.get(name);
  if (owner && owner !== path)
    report('structure/placement', path, 'Move this directory to ' + owner + '/.');
  if (name === 'apps' || (name === 'src' && !members.some((dir) => dir === parent))) {
    report(
      'structure/application',
      path,
      'Keep application source in frontend/src or backend/src and wire contracts in packages/contracts/src.',
    );
  }
}

const segment = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function isDomainName(name: string) {
  return segment.test(name) && !reserved.has(name) && name !== 'apps' && name !== 'src';
}

const dotted = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*$/;
const code = /\.[cm]?[jt]sx?$/;
function checkFile(path: string, parent: string, name: string, report: Report) {
  if (name.toLowerCase() === 'package.json' && !manifests.has(path)) {
    report(
      'workspace/nested',
      path,
      'Remove this manifest. Only the root and three approved workspaces may own packages.',
    );
  }
  if (name === 'pnpm-workspace.yaml' && parent)
    report('workspace/nested', path, 'Use only the root workspace definition.');
  if (!code.test(name)) return;
  checkRole(path, name, report);
  if (
    [
      '',
      'frontend',
      'backend',
      'packages',
      'packages/contracts',
      'frontend/src',
      'backend/src',
    ].includes(parent) &&
    !(name.includes('.config.') && !parent.endsWith('/src')) &&
    path !== 'frontend/src/vite-env.d.ts'
  ) {
    report(
      'structure/source',
      path,
      'Move implementation into an approved source area within its workspace.',
    );
  }
  if (
    /^(frontend|backend|packages\/contracts)\/src\//.test(path) &&
    !(path.startsWith('frontend/') ? /\.tsx?$/ : /\.ts$/).test(name)
  ) {
    report('structure/typescript', path, 'Use .ts or .tsx for application and contract code.');
  }
  if (/^(frontend\/src\/features|backend\/src\/modules)$/.test(parent)) {
    report('structure/domain', path, 'Create a named directory for the feature or module.');
  }
}

function checkRole(path: string, name: string, report: Report) {
  if (
    /\.(controller|repository|service|routes|policy|module)\.(test\.)?tsx?$/.test(name) &&
    !path.startsWith('backend/src/modules/')
  ) {
    report('structure/module', path, 'Move backend business roles to backend/src/modules/<name>/.');
  }
  if (/\.(feature|page)\.(test\.)?tsx?$/.test(name) && !path.startsWith('frontend/src/features/')) {
    report('structure/feature', path, 'Move business UI to frontend/src/features/<name>/.');
  }
  if (/\.contract\.(test\.)?tsx?$/.test(name) && !path.startsWith('packages/contracts/src/')) {
    report('structure/contract', path, 'Move wire contracts to packages/contracts/src/.');
  }
}

export function checkStructure(root: string, entries: ReturnType<typeof walk>, report: Report) {
  validatePackages(root, new Set(entries.filter((e) => !e.directory).map((e) => e.path)), report);
  for (const dir of members) {
    if (!entries.some((item) => item.directory && item.path === dir + '/src')) {
      report(
        'structure/required',
        dir + '/src',
        'Restore the approved workspace source directory.',
      );
    }
  }
  for (const { path, directory } of entries) {
    const split = path.lastIndexOf('/');
    const parent = split < 0 ? '' : path.slice(0, split);
    const name = path.slice(split + 1);
    if (directory) checkDirectory(path, parent, name, report);
    else checkFile(path, parent, name, report);
    checkName(path, name, parent, directory, report);
  }
}

function checkName(path: string, name: string, parent: string, directory: boolean, report: Report) {
  if (parent && !/^(frontend|backend|packages|scripts|docs)\//.test(path)) return;
  if (!parent && directory) return;
  if (['.prettierrc.json', '.eslintrc.json', '.jscpd.json'].includes(name)) return;
  if (path === 'frontend/public/.well-known') return;
  if (/^backend\/src\/db\/migrations\/\d+_[a-z0-9_-]+$/.test(path)) return;
  if (
    directory
      ? !segment.test(name)
      : /\.(?:[cm]?[jt]sx?|css|json|html|prisma|ya?ml)$/i.test(name) && !dotted.test(name)
  ) {
    report(
      'structure/naming',
      path,
      'Rename to lowercase kebab-case, with dot-separated file roles such as user-profile.test.ts.',
    );
  }
}
