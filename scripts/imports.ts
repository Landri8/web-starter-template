import { resolve, relative, sep } from 'node:path';
import ts from 'typescript';
import type { Member, Report } from './structure.ts';

export function readImports(path: string, text: string, report: Report) {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const imports: { specifier: string; location: string }[] = [];
  function record(node: ts.Node) {
    const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
    const location = path + ':' + line;
    if (ts.isStringLiteralLike(node)) {
      imports.push({ specifier: node.text, location });
    } else {
      report(
        'imports/dynamic',
        location,
        'Use a literal module path or a map of literal import() calls so boundaries can be verified.',
      );
    }
  }
  function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier) record(node.moduleSpecifier);
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      record(node.argument.literal);
    } else if (ts.isExternalModuleReference(node)) {
      record(node.expression);
    } else if (ts.isCallExpression(node)) {
      const caller = node.expression;
      if (ts.isPropertyAccessExpression(caller) && caller.getText(source) === 'import.meta.glob') {
        record(node);
      }
      if (
        caller.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(caller) && caller.text === 'require')
      ) {
        record(node.arguments[0] ?? node);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return imports;
}

const requiredOptions = [
  'strict',
  'noUncheckedIndexedAccess',
  'exactOptionalPropertyTypes',
  'noImplicitOverride',
  'noFallthroughCasesInSwitch',
  'noImplicitReturns',
  'noUnusedLocals',
  'noUnusedParameters',
  'useUnknownInCatchVariables',
  'forceConsistentCasingInFileNames',
  'verbatimModuleSyntax',
  'noEmitOnError',
] as const;
const strictOptions = [
  'noImplicitAny',
  'noImplicitThis',
  'strictNullChecks',
  'strictFunctionTypes',
  'strictBindCallApply',
  'strictPropertyInitialization',
  'alwaysStrict',
  'strictBuiltinIteratorReturn',
] as const;

export function resolver(root: string, member: Member, report: Report) {
  const config = resolve(root, member, 'tsconfig.json');
  const parsed = ts.getParsedCommandLineOfConfigFile(
    config,
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic(diagnostic) {
        throw new Error(
          config + ' ' + ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '),
        );
      },
    },
  );
  if (!parsed) throw new Error('Restore ' + config + ' to resolve imports.');
  const weakened = [
    ...requiredOptions.filter((option) => parsed.options[option] !== true),
    ...strictOptions.filter((option) => parsed.options[option] === false),
  ];
  if (weakened.length)
    report(
      'typescript/strict',
      member + '/tsconfig.json',
      'Restore inherited safety settings in this project or tsconfig.base.json: ' +
        weakened.join(', '),
    );
  const cache = ts.createModuleResolutionCache(root, (s) => s, parsed.options);
  return (from: string, specifier: string) => {
    const file = resolve(root, from);
    const result = ts.resolveModuleName(
      specifier,
      file,
      parsed.options,
      ts.sys,
      cache,
      undefined,
      ts.ModuleKind.ESNext,
    ).resolvedModule;
    if (result && !result.isExternalLibraryImport) {
      return relative(root, result.resolvedFileName).split(sep).join('/');
    }
    return undefined;
  };
}
