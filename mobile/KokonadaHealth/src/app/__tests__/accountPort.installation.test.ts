// The Google sign-in binds this phone (http.md H-34, H-51): the server's nonce, signed by the installation key, goes with the
// exchange, and the erase token that comes back goes to the native outbox and nowhere else. The native modules are
// stateful stand-ins of the Kotlin ones; the server's nonce is a route of a fake client.
import { NativeModules, Platform } from 'react-native';
import { fakeOutbox } from '../../native/__tests__/__fixtures__/fakes';
import { googleAccountPort } from '../accountPort';
import { currentUserStore } from '../../auth/currentUser';

const UID = 'u'.repeat(24).replace(/u/g, 'c');
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const ERASE = `${b64({ alg: 'HS256' })}.${b64({ typ: 'erase', exp: 1_800_000_000 })}.sig`;

// The id token Google hands over: a JWT whose subject names the account.
const mockIdToken = { value: '' };
const ID_TOKEN = `${b64({ alg: 'RS256' })}.${b64({ sub: '117', email: 'd@example.com' })}.sig`;
const mockNet = { nonce: true, asked: [] as string[], sends: [] as any[], erase: null as string | null, exportAnswer: { exportedAt: 'x' } as unknown };
jest.mock('../../auth/auth', () => ({
  googleStep: async () => ({ type: 'idToken', stage: 'google', idToken: mockIdToken.value }),
  exchangeGoogle: async (_t: string, sends: unknown) => {
    mockNet.sends.push(sends);
    const uid = 'c'.repeat(24);
    return { type: 'exchanged', stage: 'exchange', record: { v: 2, access: 'a', refresh: 'r', uid }, user: { id: uid, displayName: 'D', email: 'd@example.com' }, ...(mockNet.erase ? { eraseToken: mockNet.erase } : {}) };
  },
  signOut: async () => undefined,
  googleConfirm: async () => ({ type: 'cancelled' }),
}));
const mockPlane = { epoch: 0, uid: null as string | null };
jest.mock('../../auth/session', () => ({ authSession: {
  setSession: async (r: { uid: string }) => { mockPlane.epoch += 1; mockPlane.uid = r.uid; },
  sessionEpoch: () => mockPlane.epoch, getSessionUid: () => mockPlane.uid, getRefreshToken: () => null, clear: async () => undefined,
} }));
jest.mock('../../net/apiClient', () => ({ apiClient: { send: async (method: string, path: string) => {
  mockNet.asked.push(`${method} ${path}`);
  if (path === '/api/auth/nonce') return mockNet.nonce ? { ok: true, data: { nonce: 'n-1', expiresAt: 'x' } } : { ok: false, error: 'offline' };
  if (path === '/api/auth/account/export') return { ok: true, data: mockNet.exportAnswer };
  return { ok: false, status: 404 };
} } }));

const modules = NativeModules as Record<string, unknown>;
const key = { fails: false, signed: [] as string[] };
const kokonadaInstallation = {
  sign: async (purpose: string, account: string, nonce: string) => { if (key.fails) return null; key.signed.push(`${purpose} ${account} ${nonce}`); return { installationId: 'i-1', publicKey: 'k', model: 'Pixel 8', sig: `sig(${nonce})` }; },
  installationId: async () => (key.fails ? null : 'i-1'),
};

let box: ReturnType<typeof fakeOutbox>;
beforeEach(() => {
  (Platform as any).OS = 'android';
  Object.assign(mockNet, { nonce: true, asked: [], sends: [], erase: ERASE });
  Object.assign(key, { fails: false, signed: [] });
  mockIdToken.value = ID_TOKEN;
  box = fakeOutbox();
  modules.KokonadaOutbox = box.mod;
  modules.KokonadaInstallation = kokonadaInstallation;
});
afterEach(() => {
  for (const n of ['KokonadaOutbox', 'KokonadaInstallation', 'KokonadaExport']) delete modules[n];
  (Platform as any).OS = 'ios';
  currentUserStore.getState().clear();
});

describe('a Google sign-in on a phone with an installation key', () => {
  it('sends the signed nonce, and the outbox holds the erase token under the account with its expiry', async () => {
    const p = googleAccountPort();
    const out = await p.signInGoogle('he');
    expect(out.type).toBe('signedIn');
    expect(mockNet.asked).toEqual(['POST /api/auth/nonce']);
    expect(mockNet.sends).toEqual([{ installation: { installationId: 'i-1', publicKey: 'k', model: 'Pixel 8', nonce: 'n-1', sig: 'sig(n-1)' } }]);
    expect(key.signed).toEqual(['sign_in google:117 n-1']);
    await new Promise((r) => setImmediate(r));
    expect(box.s.tokens.get(UID)).toBe(ERASE);
    expect(box.s.expiries.get(UID)).toBe(new Date(1_800_000_000_000).toISOString());
    // It is in no JS state: not in the answer, the port's session or the identity.
    expect(JSON.stringify([out, p.session(), currentUserStore.getState()])).not.toContain(ERASE);
  });

  it.each([
    ['the key store fails', () => { key.fails = true; }],
    ['the server gives no nonce', () => { mockNet.nonce = false; }],
  ])('%s: the person still signs in, without an erase token', async (_l, break_) => {
    break_();
    mockNet.erase = null;
    expect((await googleAccountPort().signInGoogle('he')).type).toBe('signedIn');
    expect(mockNet.sends).toEqual([{}]);
    await new Promise((r) => setImmediate(r));
    expect(box.s.tokens.size).toBe(0);
  });

  it('an id token that names no account is signed for none: the person signs in without an installation', async () => {
    mockIdToken.value = 'not-a-jwt';
    expect((await googleAccountPort().signInGoogle('he')).type).toBe('signedIn');
    expect([mockNet.asked, mockNet.sends, key.signed]).toEqual([[], [{}], []]);
  });

  it('a build without the module asks for no nonce', async () => {
    delete modules.KokonadaInstallation;
    expect((await googleAccountPort().signInGoogle('he')).type).toBe('signedIn');
    expect([mockNet.asked, mockNet.sends]).toEqual([[], [{}]]);
  });
});

describe('the export on a phone that can keep its file (http.md H-49)', () => {
  const kept: string[] = [];
  const pages: string[] = [];
  const room = { left: true };
  beforeEach(() => {
    kept.length = 0; pages.length = 0; room.left = true;
    modules.KokonadaExport = { keep: async (json: string, html: string) => { if (!room.left) return null; kept.push(json); pages.push(html); return { handle: 'h1', size: 1_572_864 }; } };
  });

  it('the server\'s answer and a page to read made from it go to native code, and the store gets their handle and real size', async () => {
    const p = googleAccountPort(() => ({ id: UID, kind: 'google', email: 'd@example.com', newPhoneUntil: null, name: null }));
    expect(await p.exportData({})).toEqual({ ok: true, data: { handle: 'h1', sizeLabel: '1.5 MB' } });
    expect(kept.map((j) => JSON.parse(j))).toEqual([mockNet.exportAnswer]);
    expect(pages[0]).toMatch(/^<!doctype html>\n<html lang="he" dir="rtl">/);
  });

  it('the page is in the language the app speaks when it is made', async () => {
    let lang: 'he' | 'en' = 'he';
    const p = googleAccountPort(() => ({ id: UID, kind: 'google', email: 'd@example.com', newPhoneUntil: null, name: null }), undefined, () => lang);
    lang = 'en';
    await p.exportData({});
    expect(pages[0]).toContain('<html lang="en" dir="ltr">');
  });

  it('a phone with no room says so', async () => {
    room.left = false;
    const p = googleAccountPort(() => ({ id: UID, kind: 'google', email: 'd@example.com', newPhoneUntil: null, name: null }));
    expect(await p.exportData({})).toEqual({ ok: false, code: 'NO_SPACE' });
  });
});
