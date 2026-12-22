import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { Graph, alg } from '@dagrejs/graphlib';
import { readImports, resolver } from './imports.ts';
import { members, type Member, type Report } from './structure.ts';

const database =
  /^(?:@prisma\/|prisma$|pg(?:\/|$)|postgres(?:\/|$)|drizzle-orm(?:\/|$)|kysely(?:\/|$))/;
const http =
  /^(?:express(?:-serve-static-core)?|@types\/express|(?:node:)?https?2?|supertest)(?:\/|$)/;
const repository = /\.repository\.ts$/;
// The public module entry can register handlers inline, without a controller file.
const controller = /(?:\.(?:controller|routes)|^backend\/src\/modules\/[^/]+\/index)\.ts$/;
const tests = /\.(?:test|spec)\.tsx?$/;

function checkFrontend(from: string, to: string) {
  const [, , area, feature] = from.split('/');
  const [, , destination, owner] = to.split('/');
  if (destination === 'app' && area !== 'app')
    return 'Keep composition in app/. Pass dependencies into features or shared code.';
  if (destination !== 'features') return;
  if (area === 'app' && /^frontend\/src\/features\/[^/]+\/index\.tsx?$/.test(to)) return;
  if (area === 'features' && owner === feature) return;
  return 'Compose features in app/ using each feature’s index.ts public API. Keep shared/ independent.';
}

function checkBackend(from: string, to: string) {
  const [, , area, domain] = from.split('/');
  const [, , destination, owner] = to.split('/');
  if (area === 'app') {
    if (destination === 'modules' && !/^backend\/src\/modules\/[^/]+\/index\.ts$/.test(to)) {
      return 'Import the module public index.ts in app/.';
    }
    return;
  }
  if (area === 'core' || area === 'db') {
    if (area !== destination)
      return 'Keep ' + area + '/ independent of other backend areas. Inject configuration in app/.';
    return;
  }
  if (destination === 'app') return 'Keep composition in app/. Inject the needed dependency.';
  if (destination === 'modules' && domain !== owner)
    return 'Compose modules in app/. Cross-module APIs require an approved exception.';
  if (destination === 'db' && !repository.test(from))
    return 'Move database access to a module repository.';
  return undefined;
}

function externalIssue(member: Member, from: string, specifier: string) {
  if (/^@starter(?:\/|$)/.test(specifier)) {
    return 'Use only explicit @starter/contracts exports across workspace boundaries.';
  }
  if (
    member === 'packages/contracts' &&
    !/^zod(?:\/|$)/.test(specifier) &&
    !(tests.test(from) && specifier === 'vitest')
  ) {
    return 'Keep contracts platform independent. Use only Zod or relative contract modules.';
  }
  if (
    database.test(specifier) &&
    !(member === 'backend' && (from.startsWith('backend/src/db/') || repository.test(from)))
  ) {
    return 'Use database drivers only in backend repositories or db/ infrastructure.';
  }
  if (member === 'backend' && /\.service\.ts$/.test(from) && http.test(specifier)) {
    return 'Map HTTP inputs in the controller and pass plain values to services.';
  }
  return undefined;
}

function localIssue(member: Member, from: string, to: string) {
  if (!to.startsWith(member + '/src/'))
    return 'Stay in this workspace’s src/. Use @starter/contracts exports for shared wire definitions.';
  if (!tests.test(from) && tests.test(to)) return 'Move reusable behavior out of tests.';
  if (member === 'frontend') return checkFrontend(from, to);
  if (member === 'backend') return checkBackend(from, to);
  return undefined;
}

function checkUnresolved(
  member: Member,
  from: string,
  path: string,
  location: string,
  report: Report,
) {
  if (path.startsWith('.') && /\.(css|svg|png|webp|jpg|woff2?)$/.test(path)) {
    const asset = posix.join(posix.dirname(from), path);
    const issue = localIssue(member, from, asset);
    if (issue) report('imports/boundary', location, asset + ' — ' + issue);
    return;
  }
  report(
    'imports/unresolved',
    location,
    'Resolve ' + path + ' to an existing file using workspace aliases or relative paths.',
  );
}

function checkSource(
  root: string,
  member: Member,
  from: string,
  lookup: ReturnType<typeof resolver>,
  exports: Set<string>,
  graph: Graph,
  report: Report,
) {
  const text = readFileSync(join(root, from), 'utf8');
  graph.setNode(from);
  for (const { specifier, location } of readImports(from, text, report)) {
    if (member !== 'packages/contracts' && exports.has(specifier)) continue;
    const path = specifier.replace(/[?].*$/, '');
    const resolved = lookup(from, path);
    if (!resolved && /^(?:[.#/]|file:)/.test(path)) {
      checkUnresolved(member, from, path, location, report);
      continue;
    }
    const issue = resolved
      ? localIssue(member, from, resolved)
      : externalIssue(member, from, specifier);
    if (issue) report('imports/boundary', location, (resolved ?? specifier) + ' — ' + issue);
    if (resolved || http.test(path)) graph.setEdge(from, resolved ?? path);
  }
}

export function checkDependencies(root: string, files: string[], report: Report) {
  const graph = new Graph();
  const manifest: unknown = JSON.parse(
    readFileSync(join(root, 'packages/contracts/package.json'), 'utf8'),
  );
  if (
    !manifest ||
    typeof manifest !== 'object' ||
    !('exports' in manifest) ||
    !manifest.exports ||
    typeof manifest.exports !== 'object'
  ) {
    throw new Error('packages/contracts/package.json must declare explicit public exports.');
  }
  const exports = new Set(
    Object.keys(manifest.exports).map((key) => '@starter/contracts' + key.slice(1)),
  );
  for (const member of members) {
    const lookup = resolver(root, member, report);
    for (const from of files) {
      if (from.startsWith(member + '/src/') && /\.[cm]?[jt]sx?$/.test(from)) {
        checkSource(root, member, from, lookup, exports, graph, report);
      }
    }
  }
  for (const cycle of alg.findCycles(graph)) {
    report(
      'imports/cycle',
      cycle.sort().join(', '),
      'Break the dependency cycle by moving composition up or extracting a common leaf.',
    );
  }
  checkPersistence(graph, report);
}

function checkPersistence(graph: Graph, report: Report) {
  // A service is the approved hand-off from an HTTP controller to persistence.
  const withoutServices = graph.filterNodes((path) => !path.endsWith('.service.ts'));
  for (const from of withoutServices.nodes().filter((path) => controller.test(path))) {
    const bad = alg.preorder(withoutServices, from).find((path) => repository.test(path));
    if (bad)
      report(
        'imports/persistence',
        from,
        'Reach ' +
          bad +
          ' through a module service instead of importing persistence directly or through a barrel.',
      );
  }
  for (const from of graph.nodes().filter((path) => repository.test(path))) {
    const bad = alg
      .preorder(graph, from)
      .find(
        (path) =>
          controller.test(path) || http.test(path) || path.startsWith('backend/src/core/http/'),
      );
    if (bad)
      report(
        'imports/persistence',
        from,
        'Remove the dependency on ' +
          bad +
          '. Pass plain data to repositories, including through re-exports.',
      );
  }
}
