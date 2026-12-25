// DEC-215: the person's own words never leave the phone, and the live heart-rate number is for reading only. Two structural
// pins beside the runtime canary (noTypedTextRuntimeCanary C2 types into the words field): who may import the words store,
// who may read a word or the number, and that no outbound type can take the words.
import * as fs from 'fs';
import * as path from 'path';
import { OnPhoneWords } from '../storage/wordsStore';
import type { ClientToServerV3, PutAnswersBody, PutNextPlanBody } from '../net/wire';
import type { Proof } from '../state/v3/accountPort';
import type { MomentsApi } from '../net/momentsApi';
import type { ShareCard } from '../design/pg/share/shareCardModel';
import type { StartArgs } from '../net/setClient';

const SRC = path.resolve(__dirname, '..');
function walk(dir: string, out: string[] = []): string[] {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) { if (name !== '__tests__' && name !== 'node_modules') walk(p, out); }
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/.*$/gm, '');
const FILES = walk(SRC).map((f) => ({ rel: path.relative(SRC, f).replace(/\\/g, '/'), code: strip(fs.readFileSync(f, 'utf8')) }));
const naming = (re: RegExp) => FILES.filter((f) => re.test(f.code)).map((f) => f.rel).sort();

describe('the words stay on the phone', () => {
  it('only the store, the account slice and the phone\'s own side door name the words store', () => {
    expect(naming(/storage\/wordsStore|\.\/wordsStore/)).toEqual(['state/v3/accountPort.ts', 'state/v3/accountSlice.ts', 'state/v3/appStore.ts']);
  });

  it('no client, socket, outbox, health or auth file names the words at all', () => {
    const WORDS = /\b(ownWords|setOwnWords|momentWords|OnPhoneWords|OnPhoneExport|WordsStore|forExport)\b/;
    const bad = FILES.filter((f) => /^(net|auth|health|native|navigation|design|experience|app)\//.test(f.rel) && WORDS.test(f.code)).map((f) => f.rel);
    expect(bad).toEqual([]);
    // The control: the pattern does see them where they live.
    expect(WORDS.test(FILES.find((f) => f.rel === 'state/v3/appStore.ts')!.code)).toBe(true);
  });

  it('in the state layer nothing takes the text out: read() is called only by the words store itself', () => {
    expect(FILES.filter((f) => /^(state\/v3|storage)\//.test(f.rel) && /\.read\(\)/.test(f.code)).map((f) => f.rel)).toEqual(['storage/wordsStore.ts']);
  });

  it('nothing in the words store logs', () => {
    expect(FILES.find((f) => f.rel === 'storage/wordsStore.ts')!.code).not.toMatch(/console\.|\blog\(/);
  });

  it('no outbound type can carry them: the compiler refuses each (tsc checks every line below)', () => {
    const w = new OnPhoneWords('kn-canary');
    // @ts-expect-error a string field never takes them
    const s: string = w;
    // @ts-expect-error set_start
    const start: ClientToServerV3['set_start'] = { v: 3, reqId: 1, contextKey: w, lang: 'he', from: { kind: 'next', planVersion: 1 }, taps: [] };
    // @ts-expect-error the arguments of a build
    const args: Partial<StartArgs> = { words: w };
    // @ts-expect-error H-07
    const answers: PutAnswersBody = { fit: 'yes', reasons: [w], howNow: null, mode: 'asked' };
    // @ts-expect-error H-02
    const plan: Partial<PutNextPlanBody> = { words: w };
    // @ts-expect-error a proof of the account calls
    const proof: Proof = { password: w };
    // @ts-expect-error a share card
    const card: Partial<ShareCard> = { word: w };
    // @ts-expect-error a sentence report
    const report: Parameters<MomentsApi['report']>[1] = w; // BE-843: H-13 goes through the moments client
    expect(JSON.stringify([s, start, args, answers, plan, proof, card, report])).not.toContain('kn-canary');
  });
});

describe('the live heart-rate number is for reading only (DEC-207)', () => {
  it('no pebble, motion, ink, request, socket or log file names it', () => {
    const LIVE = /\b(bodyReading|BodyReading|s\.liveHr|LIVE_FRESH_MS)\b/;
    expect(FILES.filter((f) => /^(design|net|navigation|native|auth)\//.test(f.rel) && LIVE.test(f.code)).map((f) => f.rel)).toEqual([]);
    for (const rel of ['state/v3/pebbleFace.ts', 'state/v3/setMachine.ts', 'state/v3/plate.ts', 'state/v3/planDraft.ts']) {
      expect(FILES.find((f) => f.rel === rel)!.code).not.toMatch(/liveHr|bodyReading/);
    }
    expect(FILES.filter((f) => /^state\/v3\//.test(f.rel) && /console\.[a-z]+\([^;]*(liveHr|bpm)/.test(f.code))).toEqual([]);
  });
});
