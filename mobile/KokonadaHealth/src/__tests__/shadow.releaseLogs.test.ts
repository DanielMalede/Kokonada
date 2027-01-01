/// <reference types="node" />
// MB-634, MB-775 (SP-11, SP-12): what a release build writes to the phone's log. Anyone with adb or a bug report reads
// it, so no id, health count, song, typed word or raw error text goes there. Every console call is either behind
// __DEV__ on its own line, or carries only fixed words and the closed names listed here; every android.util.Log call is
// behind BuildConfig.DEBUG, and even there none names a song, a place in it, a client id, a token or an error's text.
import * as fs from 'fs';
import * as path from 'path';

const APP = path.resolve(__dirname, '..', '..');

function walk(dir: string, keep: RegExp, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isSymbolicLink() || ['node_modules', '__tests__', 'build', 'test', 'androidTest', 'lab'].includes(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, keep, out);
    else if (keep.test(e.name)) out.push(full);
  }
  return out;
}
const rel = (f: string) => path.relative(APP, f).replace(/\\/g, '/');

/** The arguments of the call whose "(" is at `open`. */
function argsAt(src: string, open: number): string {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '(') depth += 1;
    else if (src[i] === ')') { depth -= 1; if (depth === 0) return src.slice(open + 1, i); }
  }
  return src.slice(open + 1);
}

type Call = { at: string; before: string; args: string };
function calls(file: string, src: string, re: RegExp): Call[] {
  const out: Call[] = [];
  for (const m of src.matchAll(re)) {
    const start = src.lastIndexOf('\n', m.index) + 1;
    const before = src.slice(start, m.index);
    if (/^\s*(\/\/|\*|\/\*)/.test(before)) continue; // a comment
    out.push({ at: `${file}:${src.slice(0, m.index).split('\n').length}`, before, args: argsAt(src, m.index! + m[0].length - 1) });
  }
  return out;
}

/** What a call names outside its fixed words: `${...}` counts, the text around it does not. */
function names(args: string): string[] {
  const inside = [...args.matchAll(/\$\{([^}]*)\}/g)].map((m) => m[1]).join(' ');
  const bare = args.replace(/\/\/.*$/gm, '').replace(/`(?:\\.|[^`\\])*`|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g, ' ');
  return `${bare} ${inside.replace(/'[^']*'/g, ' ')}`.match(/[A-Za-z_$][\w$]*(?:(?:\?\.|\.)[A-Za-z_$][\w$]*)*/g) ?? [];
}

// Closed values: our own codes and states, socket.io's own close reasons, and the names of our config keys.
const CLOSED = new Set([
  'code', 'reason', 'e.event', 'e.code', 'ack.code', 'ready', 'connected', 'this.state', 'this.reconnectBudget',
  'missingSpotifyConfig.join',
  'REFUSED_CODES.includes', // appStore `refused`: the code is printed only when it is on that closed list
]);
const JS = /\bconsole\.(?:log|warn|error|info|debug|trace)\(/g;
const offending = (list: Call[]) => list.filter((c) => !c.before.includes('__DEV__') && names(c.args).some((n) => !CLOSED.has(n))).map((c) => c.at);

const KT = /\bLog\.(?:v|d|i|w|e|wtf)\(/g;
const PERSONAL = /uri|position|duration|token|clientId|\.message|\.error\b|imageUri/i;

describe('the release log', () => {
  it('the scan sees what it must (a synthetic source of each kind)', () => {
    const src = [
      "console.log('a', track.uri);",
      "if (__DEV__) console.log('b', track.uri);",
      'console.warn(`c ${e.message}`);',
      "console.warn('d', code);",
      "// console.log('e', track.uri);",
      "console.log('f',\n  payload?.reqId);",
    ].join('\n');
    expect(offending(calls('x.ts', src, JS))).toEqual(['x.ts:1', 'x.ts:3', 'x.ts:6']);
  });

  it('JavaScript: a console call outside __DEV__ carries fixed words and closed names only', () => {
    const files = [...walk(path.join(APP, 'src'), /\.tsx?$/), ...walk(path.join(APP, 'modules'), /\.tsx?$/), path.join(APP, 'App.tsx'), path.join(APP, 'index.js')];
    const all = files.flatMap((f) => calls(rel(f), fs.readFileSync(f, 'utf8'), JS));
    expect(all.length).toBeGreaterThan(20);
    expect(offending(all)).toEqual([]);
  });

  it('Kotlin: every Log call is behind BuildConfig.DEBUG and names nothing personal', () => {
    const files = [...walk(path.join(APP, 'modules'), /\.(kt|java)$/), ...walk(path.join(APP, 'android', 'app', 'src'), /\.(kt|java)$/)];
    const all = files.flatMap((f) => calls(rel(f), fs.readFileSync(f, 'utf8'), KT));
    expect(all.some((c) => c.at.includes('SpotifyRemoteModule.kt'))).toBe(true);
    expect(all.filter((c) => !c.before.includes('BuildConfig.DEBUG')).map((c) => c.at)).toEqual([]);
    // The fixed words may say "token" or "image"; what is put into them may not.
    expect(all.filter((c) => [...c.args.matchAll(/\$\{?([^}"]*)/g)].some((m) => PERSONAL.test(m[1]))).map((c) => c.at)).toEqual([]);
    for (const f of files) expect(fs.readFileSync(f, 'utf8')).not.toMatch(/printStackTrace\(|\bprintln\(/);
  });
});
