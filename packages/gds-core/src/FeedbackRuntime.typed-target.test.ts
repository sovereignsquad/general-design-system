import { resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../../..');

describe('typed target contract', () => {
  it('rejects requireTypedTarget without targetName at compile time', () => {
    const { config } = ts.readConfigFile(resolve(root, 'tsconfig.base.json'), ts.sys.readFile);
    const { options } = ts.parseJsonConfigFileContent(config, ts.sys, root);
    const program = ts.createProgram([resolve(__dirname, 'FeedbackRuntime.typed-target.test-fixture.tsx')], { ...options, noEmit: true });
    const fixture = program.getSourceFiles().find((file) => file.fileName.endsWith('typed-target.test-fixture.tsx'));
    // An unused `@ts-expect-error` is itself a diagnostic, so both directions are checked.
    expect(ts.getPreEmitDiagnostics(program, fixture).map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '))).toEqual([]);
  }, 60_000);
});
