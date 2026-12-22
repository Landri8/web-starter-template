import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import hooks from 'eslint-plugin-react-hooks';
import ts from 'typescript-eslint';

const htmlRestriction = {
  selector: 'JSXAttribute[name.name="dangerouslySetInnerHTML"]',
  message: 'Render data as React text. Review any requirement for rich HTML separately.',
};
const transportRestriction = {
  selector:
    'MemberExpression[object.name=/^(window|globalThis|self)$/][property.name=/^(fetch|XMLHttpRequest)$/]',
  message: 'Use the shared API client for HTTP operations.',
};
const naming = [
  { selector: 'typeLike', format: ['PascalCase'] },
  { selector: 'parameter', format: ['camelCase'], leadingUnderscore: 'allow' },
  { selector: 'variable', format: ['camelCase'] },
  { selector: 'variable', modifiers: ['const'], format: ['camelCase', 'UPPER_CASE'] },
  { selector: 'function', format: ['camelCase'] },
  { selector: 'typeParameter', format: ['PascalCase'] },
];

export default defineConfig(
  globalIgnores([
    'frontend/dist/**',
    'backend/dist/**',
    'packages/contracts/dist/**',
    '.deploy/backend/**',
    'coverage/**',
    'dist/**',
    'frontend/coverage/**',
    'backend/coverage/**',
    'packages/contracts/coverage/**',
    'frontend/playwright-report/**',
    'frontend/test-results/**',
    'backend/src/db/generated/**',
  ]),
  { linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' } },
  js.configs.recommended,
  {
    rules: {
      'no-console': 'error',
      'no-debugger': 'error',
      'no-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-properties': [
        'error',
        ...['$queryRawUnsafe', '$executeRawUnsafe'].map((property) => ({
          property,
          message: 'Use parameterized Prisma operations or tagged templates.',
        })),
        ...['innerHTML', 'outerHTML', 'insertAdjacentHTML'].map((property) => ({
          property,
          message: 'Use textContent or render React children.',
        })),
      ],
      complexity: ['error', { max: 15, variant: 'modified' }],
      'max-depth': ['error', 4],
      'no-duplicate-imports': ['error', { allowSeparateTypeImports: true }],
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [ts.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/naming-convention': ['error', ...naming],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/consistent-type-exports': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { args: 'all', argsIgnorePattern: '^_', caughtErrors: 'all' },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  { files: ['backend/src/app/server.ts'], rules: { 'no-console': ['error', { allow: ['info'] }] } },
  { files: ['scripts/**/*.ts'], rules: { 'no-console': ['error', { allow: ['error'] }] } },
  {
    files: ['frontend/src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': hooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
  {
    files: ['frontend/src/**/*.tsx'],
    rules: {
      '@typescript-eslint/naming-convention': [
        'error',
        ...naming.filter((item) => item.selector !== 'function'),
        { selector: 'function', format: ['camelCase', 'PascalCase'] },
        { selector: 'variable', types: ['function'], format: ['camelCase', 'PascalCase'] },
      ],
    },
  },
  {
    files: ['backend/src/modules/**/*.repository.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'TSTypeReference[typeName.name=/^(Request|Response|IncomingMessage|ServerResponse)$/]',
          message:
            'Pass plain data to repositories. Keep HTTP request/response types in controllers.',
        },
      ],
    },
  },
  {
    files: ['frontend/src/**/*.{ts,tsx}'],
    ignores: ['frontend/src/shared/api/client.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...['fetch', 'XMLHttpRequest'].map((name) => ({
          name,
          message: 'Use the contract client in #shared/api/client.ts.',
        })),
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['axios', 'axios/*', 'ky', 'ky/*', 'superagent', 'node-fetch', 'undici'],
              message: 'Use the shared API client.',
            },
          ],
        },
      ],
      'no-restricted-syntax': ['error', transportRestriction, htmlRestriction],
    },
  },
  {
    files: ['frontend/src/**/*.tsx'],
    ignores: ['frontend/src/shared/ui/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        transportRestriction,
        htmlRestriction,
        {
          selector: 'JSXOpeningElement[name.name=/^(button|input|textarea|select|dialog|table)$/]',
          message: 'Use the matching shared/ui control. Extend it there if necessary.',
        },
      ],
    },
  },
  prettier,
);
