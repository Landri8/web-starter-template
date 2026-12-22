import { checkDependencies } from './dependencies.ts';
import { checkStructure, walk, type Report } from './structure.ts';

const mode = process.argv[2] ?? 'all';
if (!['all', 'structure', 'dependencies'].includes(mode) || process.argv.length > 3) {
  throw new Error('Expected node scripts/check-architecture.ts [structure|dependencies]');
}
const root = process.cwd();
const report: Report = (rule, path, fix) => {
  console.error('[' + rule + '] ' + path + ' — ' + fix);
  process.exitCode = 1;
};
try {
  const entries = walk(root, report);
  if (mode !== 'dependencies') checkStructure(root, entries, report);
  if (mode !== 'structure')
    checkDependencies(
      root,
      entries.filter((e) => !e.directory).map((e) => e.path),
      report,
    );
} catch (error) {
  report('architecture/config', root, 'Check workspace paths and configuration. ' + String(error));
}
