import { mkdirSync, writeFileSync } from 'node:fs';
import { openApiDocument } from '@starter/contracts/openapi';

mkdirSync('dist', { recursive: true });
writeFileSync('dist/openapi.json', JSON.stringify(openApiDocument(), null, 2) + '\n');
