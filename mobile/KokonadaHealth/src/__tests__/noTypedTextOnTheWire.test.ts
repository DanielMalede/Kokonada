// Owner ruling 2026-12-22 (round 4, item 4-1): a structural pin, so a later edit cannot quietly put
// the user's typed words back on a socket emit or an HTTP body. The text box is local-only input.
import * as fs from 'fs';
import * as path from 'path';

const SRC = path.resolve(__dirname, '..');

function walk(dir: string, out: string[] = []): string[] {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) { if (name !== '__tests__' && name !== 'node_modules') walk(p, out); }
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}
const FILES = walk(SRC).map((f) => ({ rel: path.relative(SRC, f).replace(/\\/g, '/'), text: fs.readFileSync(f, 'utf8') }));
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/.*$/gm, '');
const TEXT_KEY = /\b(textPrompt|text_prompt|freeText|free_text|journalText|journal_text|journalWords)\b/;

describe('no typed text on the wire (src, excluding tests)', () => {
  it('the scan sees the code it is meant to guard', () => {
    const rels = FILES.map((f) => f.rel);
    expect(rels).toContain('net/socketClient.ts');
    expect(rels).toContain('net/wire.ts');
    expect(rels).toContain('experience/playback/playbackServices.ts');
  });

  it('no emit(...) payload and no HTTP/send body names a free-text field', () => {
    const offenders: string[] = [];
    for (const f of FILES) {
      const code = stripComments(f.text);
      const emit = /\.emit\(\s*[^,)]+,\s*\{[^}]*\}/g;
      const body = /\b(?:body|payload|data)\s*:\s*(?:JSON\.stringify\(\s*)?\{[^}]*\}/g;
      for (const re of [emit, body]) for (const m of code.matchAll(re)) if (TEXT_KEY.test(m[0])) offenders.push(`${f.rel}: ${m[0].slice(0, 90)}`);
    }
    expect(offenders).toEqual([]);
  });

  it('the wire layers (src/net, src/app, src/state/v3, src/auth) never name a free-text field in code', () => {
    const offenders = FILES
      .filter((f) => /^(net|app|state\/v3|auth)\//.test(f.rel))
      .filter((f) => TEXT_KEY.test(stripComments(f.text)))
      .map((f) => f.rel);
    expect(offenders).toEqual([]);
  });

  it('the v2 Generate screen no longer reads the typed text at all: no engagement weighting, no prompt scroll (RA-5)', () => {
    const screen = FILES.find((f) => f.rel === 'experience/generate/GenerateScreen.tsx')!;
    const code = stripComments(screen.text);
    expect(TEXT_KEY.test(code)).toBe(false);
    expect(/\bpromptRef\b|\bmeasureInWindow\b|\bPromptBox\b/.test(code)).toBe(false);
  });

  it('the socket intent the app wires up carries no text field', () => {
    const svc = FILES.find((f) => f.rel === 'experience/playback/playbackServices.ts')!;
    const m = stripComments(svc.text).match(/getEmotionIntent:[\s\S]*?\n\s*\},/);
    expect(m).not.toBeNull();
    expect(TEXT_KEY.test(m![0])).toBe(false);
  });
});
