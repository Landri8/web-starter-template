import {
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { format, resolveConfig } from 'prettier';
import { isDomainName } from './structure.ts';

const usage =
  'pnpm generate:feature <name> --scope frontend|backend|fullstack|contracts [--contracts] [--dry-run]';
const device = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/;

function parse(args: string[]) {
  const { positionals, values, tokens } = parseArgs({
    args,
    allowPositionals: true,
    tokens: true,
    options: {
      scope: { type: 'string' },
      contracts: { type: 'boolean' },
      'dry-run': { type: 'boolean' },
    },
  });
  const flags = tokens.filter((t) => t.kind === 'option').map((t) => t.name);
  if (new Set(flags).size !== flags.length) throw new Error('Specify each option once.');
  const [name] = positionals;
  const { scope } = values;
  if (
    positionals.length !== 1 ||
    !name ||
    !scope ||
    !['frontend', 'backend', 'fullstack', 'contracts'].includes(scope)
  )
    throw new Error('Choose one name and one supported scope.');
  if (!isDomainName(name) || !/^[a-z]/.test(name) || device.test(name) || name.length > 48)
    throw new Error(
      'Use a non-reserved lowercase kebab-case name starting with a letter (1–48 characters).',
    );
  return {
    name,
    scope,
    contracts: values.contracts || scope === 'contracts',
    dryRun: values['dry-run'] ?? false,
  };
}

function plan({ name, scope, contracts }: ReturnType<typeof parse>) {
  const camel = name.replace(/-([a-z0-9])/g, (_, char: string) => char.toUpperCase());
  const upper = camel.charAt(0).toUpperCase() + camel.slice(1);
  const title = name.charAt(0).toUpperCase() + name.slice(1).replaceAll('-', ' ');
  const files = new Map<string, string>();
  if (scope === 'frontend' || scope === 'fullstack') {
    files.set(
      `frontend/src/features/${name}/index.tsx`,
      `import { EmptyState } from '#shared/ui/feedback.tsx';

export function ${upper}Page() {
  return <EmptyState title="${title}" />;
}`,
    );
  }
  if (scope === 'backend' || scope === 'fullstack') {
    files.set(
      `backend/src/modules/${name}/index.ts`,
      `import { Router } from 'express';

export const ${camel}Router = Router();`,
    );
  }
  if (contracts) {
    files.set(
      `packages/contracts/src/${name}/index.ts`,
      `import type { Operation } from '../common/http.ts';

export const ${camel}Operations = {} as const satisfies Record<string, Operation>;`,
    );
  }
  return files;
}

// Walk each fixed parent separately, including junctions and dangling symlinks.
function preflight(root: string, file: string, name: string) {
  const base = posix.dirname(posix.dirname(file));
  let parent = root;
  for (const part of base.split('/')) {
    parent = join(parent, part);
    const stat = lstatSync(parent, { throwIfNoEntry: false });
    if (!stat && (part === 'features' || part === 'modules')) return;
    if (!stat?.isDirectory() || stat.isSymbolicLink())
      throw new Error('Restore a real source directory at ' + parent + '.');
  }
  const existing = readdirSync(parent).find((entry) => entry.toLowerCase().split('.')[0] === name);
  if (existing)
    throw new Error(base + '/' + existing + ' already exists. Extend it or choose another name.');
  if (base === 'packages/contracts/src') {
    const manifest = JSON.parse(readFileSync(join(parent, '../package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    if (Object.hasOwn(manifest.exports, './' + name))
      throw new Error(
        '@starter/contracts/' + name + ' is already exported. Extend it or choose another name.',
      );
  }
}

function create(root: string, files: Map<string, string>) {
  const created: string[] = [];
  const directories: string[] = [];
  try {
    for (const [file, content] of files) {
      const path = join(root, file);
      const folder = dirname(path);
      const base = dirname(folder);
      if (!lstatSync(base, { throwIfNoEntry: false })) {
        mkdirSync(base);
        directories.push(base);
      }
      mkdirSync(folder);
      directories.push(folder);
      writeFileSync(path, content, { flag: 'wx' });
      created.push(path);
    }
  } catch (error) {
    // Never delete an existing tree or recursively remove another writer's files.
    for (const file of created.reverse()) unlinkSync(file);
    for (const directory of directories.reverse()) rmdirSync(directory);
    throw error;
  }
}

export async function generateFeature(root: string, args: string[]) {
  const options = parse(args);
  const files = plan(options);
  const style = await resolveConfig(import.meta.filename);
  for (const [path, source] of files)
    files.set(path, await format(source, { ...style, filepath: path }));
  for (const path of files.keys()) preflight(root, path, options.name);
  if (!options.dryRun) create(root, files);
  return [...files.keys()].map((path) => (options.dryRun ? 'Would create ' : 'Created ') + path);
}

if (import.meta.main) {
  try {
    const lines = await generateFeature(resolve(import.meta.dirname, '..'), process.argv.slice(2));
    process.stdout.write(lines.join('\n') + '\n');
  } catch (error) {
    console.error(
      '[generate:feature] ' +
        (error instanceof Error ? error.message : 'Generation failed.') +
        '\n' +
        usage,
    );
    process.exitCode = 1;
  }
}
