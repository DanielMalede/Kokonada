/// <reference types="node" />
// shadow.p3MoreOutcomeTypes (#336 /ship resilience audit, RA-1, S2): CI runs jest, not tsc, so the compile-time pin
// in shadow.p3MoreOutcome is type-checked here through the compiler API. The control proves a drift is reported.
// The audit's proposed test 1, as written.
import * as fs from 'fs';
import * as path from 'path';
import ts from 'typescript';
import { APP_ROOT } from '../testing/guards/productionImports';
import { canonical, createTsProgram, loadTsConfig } from '../testing/guards/tsProgram';

const PIN = path.join(APP_ROOT, 'src/__tests__/shadow.p3MoreOutcome.test.ts');

function errorsIn(overlay: Record<string, string> = {}): string[] {
  const { program } = createTsProgram([PIN], loadTsConfig(), overlay);
  const sf = program.getSourceFiles().find((f) => canonical(f.fileName) === canonical(PIN));
  if (!sf) throw new Error('the pin file is not in the program');
  return ts.getPreEmitDiagnostics(program, sf)
    .filter((d) => d.category === ts.DiagnosticCategory.Error && d.file && canonical(d.file.fileName) === canonical(PIN))
    .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'));
}

describe('shadow · RA-1 · SessionPort.commit fits MoreLikeThisDeps.commit, checked where CI looks', () => {
  it('the pin file type-checks with 0 errors', () => {
    expect(errorsIn()).toEqual([]);
  }, 120_000);

  it('control: a SessionStart with a client failure kind the core does not know is reported', () => {
    const drift = fs.readFileSync(PIN, 'utf8')
      + "\nexport type Drift = Assignable<() => Promise<{ readonly kind: 'failed'; readonly failure: { readonly source: 'client'; readonly kind: 'rateLimited' } }>, MoreLikeThisDeps['commit']>;\n";
    expect(errorsIn({ [PIN]: drift }).length).toBeGreaterThan(0);
  }, 120_000);
});
