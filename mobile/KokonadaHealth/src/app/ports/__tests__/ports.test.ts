/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';
import ts from 'typescript';
import { APP_ROOT } from '../../../testing/guards/productionImports';
import { parseSource, readSource } from '../../../testing/guards/sourceFiles';
import { canonical, createTsProgram, loadTsConfig, relToApp, type Overlay } from '../../../testing/guards/tsProgram';

// PR-SEAMS (the B1-B3 build plan, D5 A): the type-only ports under src/app/ports/ freeze the cross-batch
// contract once, so B1, B2 and B3 build their pages in parallel. Three rules hold on the real files:
//   1. each port file is types only: no statement that survives type erasure (DEC-088's "type-only port
//      files", B1 charter §0.1), so a page that imports a port pulls no runtime code into its closure;
//   2. dependencies point one way, pages -> app/ports (OPS-506): nothing a port file reaches, through any
//      import (a type import included), is under src/pages/;
//   3. AG4R3-B2-06 A (DEC-202): ConsentPort.settleOwed() is the only owed-withdrawal operation, and
//      HealthStatePort exposes owedWithdrawal as a read only.
// Each rule carries a planted control, built in memory from the real files.

const PORTS_DIR = path.join(APP_ROOT, 'src/app/ports');
const PORTS = ['shell', 'signIn', 'onboarding', 'session', 'healthState', 'playback', 'body', 'consent', 'integrations'];
const portFile = (name: string) => path.join(PORTS_DIR, `${name}.ts`);
const portFilesOnDisk = () => fs.readdirSync(PORTS_DIR).filter((f) => f.endsWith('.ts')).map((f) => path.join(PORTS_DIR, f));

/** The statements of a source that survive type erasure, each as `line: text`. */
function runtimeStatements(source: string, fileName: string): string[] {
  const file = parseSource(source, fileName);
  const out: string[] = [];
  for (const statement of file.statements) {
    if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) continue;
    if (ts.isImportDeclaration(statement)) {
      const clause = statement.importClause;
      const typeOnly = clause !== undefined && (clause.isTypeOnly
        || (clause.name === undefined && clause.namedBindings !== undefined && ts.isNamedImports(clause.namedBindings)
          && clause.namedBindings.elements.length > 0 && clause.namedBindings.elements.every((e) => e.isTypeOnly)));
      if (typeOnly) continue;
    }
    if (ts.isExportDeclaration(statement) && (statement.isTypeOnly
      || (statement.exportClause !== undefined && ts.isNamedExports(statement.exportClause)
        && statement.exportClause.elements.length > 0 && statement.exportClause.elements.every((e) => e.isTypeOnly)))) continue;
    const { line } = file.getLineAndCharacterOfPosition(statement.getStart(file));
    out.push(`${line + 1}: ${statement.getText(file).split('\n')[0]}`);
  }
  return out;
}

/** Every file the roots reach through resolved imports (type imports included), app-relative. */
function closure(roots: readonly string[], overlay: Overlay = {}): string[] {
  const { edges } = createTsProgram(roots, loadTsConfig(), overlay);
  const seen = new Set<string>(roots.map(canonical));
  const queue = [...seen];
  while (queue.length > 0) {
    for (const next of edges.get(queue.pop()!) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return [...seen].map(relToApp).filter((rel) => !rel.startsWith('..') && !/(^|\/)node_modules\//.test(rel));
}
const pagesIn = (files: readonly string[]) => files.filter((rel) => /^src\/pages\//i.test(rel));

describe('PR-SEAMS · the type-only ports (D5 A)', () => {
  it('has the nine ports the plan names, and each port file is types only', () => {
    for (const name of PORTS) expect({ name, exists: fs.existsSync(portFile(name)) }).toEqual({ name, exists: true });
    for (const file of portFilesOnDisk()) {
      expect({ file: relToApp(file), runtime: runtimeStatements(readSource(file), file) }).toEqual({ file: relToApp(file), runtime: [] });
    }
  });

  it('refuses a planted runtime statement: a const, a function, a value import, an enum and a value re-export', () => {
    const planted = [
      "export const LIMIT = 3;",
      "export function make() { return 1; }",
      "import { createContext } from 'react';",
      "export enum Lane { Open }",
      "export { CATALOG_EN } from '../../i18n/catalog.en.ts';",
    ];
    const real = readSource(portFile('session'));
    for (const line of planted) expect(runtimeStatements(`${real}\n${line}\n`, 'session.ts')).toHaveLength(1);
    expect(runtimeStatements("import type { ComponentType } from 'react';\nimport { type ReactNode } from 'react';\n", 'x.ts')).toEqual([]);
  });

  it('reaches nothing under src/pages/, through any import, a type import included (OPS-506)', () => {
    const reached = closure(portFilesOnDisk());
    expect(reached.length).toBeGreaterThanOrEqual(PORTS.length);
    expect(pagesIn(reached)).toEqual([]);
  });

  it('refuses a planted import of a page, a type import included', () => {
    const shell = portFile('shell');
    const planted = `${readSource(shell)}\nimport type { PageRoute } from '../../pages/P1/navigation/contract.ts';\n`;
    // canonical() folds case on a case-insensitive file system, so the reached path is compared folded.
    expect(pagesIn(closure(portFilesOnDisk(), { [shell]: planted })).map((rel) => rel.toLowerCase())).toEqual(['src/pages/p1/navigation/contract.ts']);
  });
});

describe('PR-SEAMS · one owed-withdrawal operation (AG4R3-B2-06 A, DEC-202)', () => {
  const program = () => createTsProgram(portFilesOnDisk(), loadTsConfig()).program;

  /** Every member of every exported interface in the ports, as `Interface.member` with its kind. */
  function members(p: ts.Program): { owner: string; name: string; method: boolean; readonly: boolean; type: string }[] {
    const checker = p.getTypeChecker();
    const out: { owner: string; name: string; method: boolean; readonly: boolean; type: string }[] = [];
    const seen = new Set<string>(); // a merged interface (declared twice) is read once
    for (const file of portFilesOnDisk()) {
      const source = p.getSourceFile(file)!;
      for (const statement of source.statements) {
        if (!ts.isInterfaceDeclaration(statement) || seen.has(statement.name.text)) continue;
        seen.add(statement.name.text);
        const type = checker.getTypeAtLocation(statement.name);
        for (const symbol of checker.getPropertiesOfType(type)) {
          const decl = symbol.valueDeclaration ?? symbol.declarations?.[0];
          const memberType = checker.getTypeOfSymbolAtLocation(symbol, statement);
          out.push({
            owner: statement.name.text,
            name: symbol.name,
            method: memberType.getCallSignatures().length > 0,
            readonly: decl !== undefined && ts.isPropertySignature(decl) && (decl.modifiers ?? []).some((m) => m.kind === ts.SyntaxKind.ReadonlyKeyword),
            type: checker.typeToString(memberType),
          });
        }
      }
    }
    return out;
  }

  it('ConsentPort.settleOwed() resolves clear or blocked, and no other port member is an owed operation', () => {
    const all = members(program());
    const owedOps = all.filter((m) => m.method && /owed|withdraw/i.test(m.name)).map((m) => `${m.owner}.${m.name}`);
    expect(owedOps).toEqual(['ConsentPort.settleOwed']);
    expect(all.find((m) => m.owner === 'ConsentPort' && m.name === 'settleOwed')?.type).toBe('() => Promise<"clear" | "blocked">');
  });

  it('HealthStatePort exposes owedWithdrawal as a read only, beside grant (E-P2-3)', () => {
    const all = members(program());
    const view = all.filter((m) => m.owner === 'HealthStateView');
    expect(view.find((m) => m.name === 'owedWithdrawal')).toMatchObject({ method: false, readonly: true, type: 'boolean' });
    expect(view.find((m) => m.name === 'grant')).toMatchObject({ method: false, readonly: true });
    const port = all.filter((m) => m.owner === 'HealthStatePort').map((m) => m.name);
    expect(port.filter((name) => /owed|withdraw|settle/i.test(name))).toEqual([]);
  });

  it('refuses a planted second owed operation on HealthStatePort', () => {
    const file = portFile('healthState');
    const planted = `${readSource(file)}\nexport interface HealthStatePort { sendOwedWithdrawal(): Promise<boolean>; }\n`;
    const p = createTsProgram(portFilesOnDisk(), loadTsConfig(), { [file]: planted }).program;
    const owedOps = members(p).filter((m) => m.method && /owed|withdraw/i.test(m.name)).map((m) => `${m.owner}.${m.name}`);
    expect(owedOps.sort()).toEqual(['ConsentPort.settleOwed', 'HealthStatePort.sendOwedWithdrawal']);
  });

  it('the ports type-check on their own', () => {
    const p = program();
    const diagnostics = ts.getPreEmitDiagnostics(p).filter((d) => d.file !== undefined && canonical(d.file.fileName).startsWith(canonical(PORTS_DIR)));
    expect(diagnostics.map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))).toEqual([]);
  });
});
