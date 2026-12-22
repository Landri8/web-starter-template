import { ESLint } from 'eslint';
import { expect, it } from 'vitest';

const eslint = new ESLint();
const filePath = 'frontend/src/app/main.tsx';

it.each([
  ['no-restricted-globals', "fetch('/api/v1/health');"],
  ['no-restricted-syntax', "window.fetch('/api/v1/health');"],
  ['no-restricted-imports', "import axios from 'axios';"],
  ['no-restricted-syntax', 'export function Duplicate(){return <button>Test</button>}'],
  ['no-console', '/* eslint-disable no-console */\nconsole.log("debug");'],
  ['no-eval', "eval('1');"],
  ['no-new-func', "new Function('return 1');"],
  ['no-restricted-properties', "document.body.innerHTML = 'x';"],
  [
    'no-restricted-syntax',
    'export function Risk(){return <div dangerouslySetInnerHTML={{__html:"text"}}/>}',
  ],
  ['no-debugger', 'debugger;'],
  ['@typescript-eslint/naming-convention', 'export const bad_name = 1;'],
  ['@typescript-eslint/no-unused-vars', "import {useState} from 'react';"],
  ['@typescript-eslint/no-explicit-any', 'export type Value = any;'],
  ['@typescript-eslint/no-unsafe-assignment', "export const value = JSON.parse('{}');"],
  ['@typescript-eslint/no-floating-promises', 'Promise.resolve(1);'],
  [
    '@typescript-eslint/consistent-type-imports',
    "import { ReactNode } from 'react'; export type View = ReactNode;",
  ],
  ['react-hooks/rules-of-hooks', 'export function Widget(){ if (enabled) useState(); }'],
  [
    'complexity',
    'export function many(n:number){' +
      Array.from({ length: 16 }, (_, i) => 'if(n===' + i + ') return n;').join('') +
      '}',
  ],
])('keeps %s active', async (rule, source) => {
  // Use the real project and parser options without writing invalid files to src/.
  const [result] = await eslint.lintText(source, { filePath });
  expect(result?.messages.map((message) => message.ruleId)).toContain(rule);
});

it('allows semantic markup with shared controls and transport', async () => {
  const [result] = await eslint.lintText(
    `import {Button} from '#shared/ui/button.tsx';
     import {api} from '#shared/api/client.ts';
     export const request = api;
     export function View(){return <section><h2>Heading</h2><Button>Test</Button></section>}`,
    { filePath },
  );
  expect(result?.messages).toEqual([]);
});

it.each(['$queryRawUnsafe', '$executeRawUnsafe'])(
  'rejects unbound Prisma calls through %s',
  async (method) => {
    const [result] = await eslint.lintText('db.' + method + '(sql);', {
      filePath: 'backend/src/db/client.ts',
    });
    expect(result?.messages.map((message) => message.ruleId)).toContain('no-restricted-properties');
  },
);
