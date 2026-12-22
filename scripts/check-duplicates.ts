import { runJscpd } from 'jscpd';

const result = runJscpd(
  [
    '--no-gitignore',
    '--fail-on-empty',
    '--exit-code',
    '1',
    '--min-lines',
    '10',
    '--min-tokens',
    '100',
    '--ignore',
    'backend/src/db/generated/**',
    'frontend/src',
    'backend/src',
    'packages/contracts/src',
    'scripts',
  ],
  { stdio: 'inherit' },
);
if (result.status !== 0) {
  console.error(
    '[quality/duplicates] See jscpd paths above. Reuse the existing implementation for substantial copies or resolve the scanner error.',
  );
  process.exitCode = 1;
}
