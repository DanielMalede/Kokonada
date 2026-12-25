// UI-820: the version gate's phone side, over the REAL REST client with a stubbed `fetch` (what goes out, what a bad answer
// does), the Play listing and the native outbox's facts. The decision itself is versionGate.test.ts's.
import * as fs from 'fs';
import * as path from 'path';
import { Linking } from 'react-native';
import { APP_VERSION_CODE } from '../../appVersion';
import type { LocalStore } from '../../state/v3/appStore';
import { UPDATE_KEY } from '../versionGate';
import { PLAY_APP_ID, PLAY_MARKET_URL, PLAY_WEB_URL } from '../versionPort';

jest.mock('../../native/outbox', () => ({
  ...jest.requireActual('../../native/outbox'),
  list: jest.fn(),
}));

/** The module as a fresh run of the app has it: its shared gate (and its six hours) start empty. */
function fresh() {
  let out!: { versionPort: typeof import('../versionPort').versionPort; outboxList: jest.Mock };
  jest.isolateModules(() => {
    out = {
      versionPort: (require('../versionPort') as typeof import('../versionPort')).versionPort,
      outboxList: (require('../../native/outbox') as { list: jest.Mock }).list,
    };
  });
  return out;
}

class Disk implements LocalStore {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); return true; }
  removeItem(k: string) { this.m.delete(k); }
}

type Reply = { status: number; body?: unknown; text?: string } | 'network';
const realFetch = globalThis.fetch;
let sent: Array<{ url: string; init: RequestInit }> = [];
function serve(...replies: Reply[]) {
  sent = [];
  globalThis.fetch = jest.fn(async (url: string, init: RequestInit) => {
    sent.push({ url: String(url), init });
    const r = replies.shift() ?? 'network';
    if (r === 'network') throw new TypeError('Network request failed');
    return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => { if (r.text !== undefined) throw new SyntaxError('Unexpected token <'); return r.body; } } as unknown as Response;
  }) as unknown as typeof fetch;
}

afterEach(() => { globalThis.fetch = realFetch; jest.restoreAllMocks(); });

describe('the request', () => {
  it('is one unauthenticated GET /health with no body and no credential, and a newer minBuild blocks and is kept', async () => {
    serve({ status: 200, body: { status: 'ok', ts: 1, minBuild: APP_VERSION_CODE + 1, minVersionName: '1.1.0' } });
    const disk = new Disk();
    const port = fresh().versionPort(disk);
    expect(await port.check()).toEqual({ need: '1.1.0', have: '1.0' });
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toMatch(/\/health$/);
    expect(sent[0].init.method).toBe('GET');
    expect(sent[0].init.body).toBeUndefined();
    expect(Object.keys(sent[0].init.headers as Record<string, string>).map((k) => k.toLowerCase())).not.toContain('authorization');
    expect(JSON.parse(disk.getItem(UPDATE_KEY)!)).toEqual({ b: APP_VERSION_CODE + 1, n: '1.1.0' });
  });

  it('this build is exactly the minimum: not blocked', async () => {
    serve({ status: 200, body: { status: 'ok', minBuild: APP_VERSION_CODE } });
    expect(await fresh().versionPort(new Disk()).check()).toBeNull();
  });

  it.each([
    ['a 500', { status: 500, body: { error: 'x' } } as Reply],
    ['a 503 maintenance', { status: 503, body: { code: 'MAINTENANCE' } } as Reply],
    ['HTML with status 200 (a captive portal)', { status: 200, text: '<html>log in</html>' } as Reply],
    ['a 404 JSON', { status: 404, body: { status: 'ok', minBuild: 99 } } as Reply],
    ['no network', 'network' as Reply],
  ])('%s is no answer: nothing blocks, nothing is kept', async (_l, reply) => {
    serve(reply);
    const disk = new Disk();
    expect(await fresh().versionPort(disk).check()).toBeUndefined();
    expect(disk.m.size).toBe(0);
  });

  it('a block, then no network at the next start: the screen still shows from the phone\'s own memory', async () => {
    const disk = new Disk();
    serve({ status: 200, body: { status: 'ok', minBuild: APP_VERSION_CODE + 4 } });
    await fresh().versionPort(disk).check();
    serve('network'); // the app is closed and opened again, with no connection
    const second = fresh().versionPort(disk);
    expect(second.remembered()).toEqual({ need: String(APP_VERSION_CODE + 4), have: String(APP_VERSION_CODE) });
    expect(await second.check()).toBeUndefined();
    expect(second.remembered()).not.toBeNull();
  });

  it('every store built in one run shares one memory: a second port does not ask again within the six hours', async () => {
    serve({ status: 200, body: { status: 'ok' } }, { status: 200, body: { status: 'ok' } });
    const disk = new Disk();
    const { versionPort } = fresh();
    await versionPort(disk).check();
    await versionPort(disk).check();
    expect(sent).toHaveLength(1);
  });
});

describe('the Play listing', () => {
  it('names the app that is built: its two addresses carry the applicationId of build.gradle', () => {
    const gradle = fs.readFileSync(path.resolve(__dirname, '../../../android/app/build.gradle'), 'utf8');
    expect([...gradle.matchAll(/^\s*applicationId\s+"([^"]+)"/gm)].map((m) => m[1])).toEqual([PLAY_APP_ID]);
    expect(PLAY_MARKET_URL).toBe('market://details?id=com.kokonadahealth');
    expect(PLAY_WEB_URL).toBe('https://play.google.com/store/apps/details?id=com.kokonadahealth');
  });

  it('opens the market address; with no Play app it opens the web page; with nothing to open it says so', async () => {
    const m = fresh();
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(undefined);
    const port = m.versionPort(new Disk());
    expect(await port.openListing()).toBe(true);
    expect(open.mock.calls).toEqual([[PLAY_MARKET_URL]]);
    open.mockReset().mockRejectedValueOnce(new Error('no handler')).mockResolvedValueOnce(undefined);
    expect(await port.openListing()).toBe(true);
    expect(open.mock.calls).toEqual([[PLAY_MARKET_URL], [PLAY_WEB_URL]]);
    open.mockReset().mockRejectedValue(new Error('no handler'));
    expect(await port.openListing()).toBe(false);
  });
});

describe('what the native outbox holds', () => {
  const item = (kind: string) => ({ kind, id: 'x', state: 'queued' });
  it('a deletion and a withdrawal are told apart; a moment deletion is neither', async () => {
    const m = fresh();
    const port = m.versionPort(new Disk());
    m.outboxList.mockResolvedValueOnce([item('account_delete')]);
    expect(await port.owed!('u1')).toEqual({ deletion: true, withdrawal: false });
    m.outboxList.mockResolvedValueOnce([item('consent_withdraw'), item('moment_delete')]);
    expect(await port.owed!('u1')).toEqual({ deletion: false, withdrawal: true });
    m.outboxList.mockResolvedValueOnce([item('moment_delete')]);
    expect(await port.owed!('u1')).toEqual({ deletion: false, withdrawal: false });
    m.outboxList.mockResolvedValueOnce([]);
    expect(await port.owed!('u1')).toEqual({ deletion: false, withdrawal: false });
    expect(m.outboxList.mock.calls.every((c) => c[0] === 'u1')).toBe(true);
  });
});
