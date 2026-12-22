import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
type Manifest = Record<string, { file: string; imports?: string[] }>;

const base = 'frontend/dist/';
const manifest = JSON.parse(readFileSync(base + '.vite/manifest.json', 'utf8')) as Manifest;
const files = new Set<string>();
function include(key: string) {
  const chunk = manifest[key];
  if (!chunk) throw new Error('Missing Vite chunk ' + key);
  if (files.has(chunk.file)) return;
  files.add(chunk.file);
  for (const dep of chunk.imports ?? []) include(dep);
}
function measure(label: string) {
  const total = [...files].reduce(
    (sum, file) => sum + gzipSync(readFileSync(base + file)).length,
    0,
  );
  process.stdout.write(label + ' JS gzip: ' + (total / 1024).toFixed(1) + ' KiB\n');
}
include('index.html');
measure('Entry');
include('src/app/routes/showcase.tsx');
measure('Initial route including entry');
