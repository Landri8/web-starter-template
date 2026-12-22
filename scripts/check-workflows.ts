import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { runOffline } from './offline-tool.ts';

const directory = '.github/workflows';
const files = readdirSync(directory).filter((file) => /\.ya?ml$/.test(file));
if (!files.includes('quality.yml')) throw new Error('Restore the required quality.yml workflow.');
for (const file of files) {
  const path = join(directory, file);
  process.stdout.write('Checking ' + path + '\n');
  const result = runOffline('actionlint', ['-'], process.cwd(), undefined, readFileSync(path));
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('Workflow validation failed for ' + path);
}
