// The proof a sign-in carries (http.md H-34, H-51): a nonce of the server, signed by this phone's key. Every failure ends in
// a sign-in without it, inside a bounded wait.
import { googleAccount, installationProof, PROOF_WAIT_MS } from '../installationProof';

const PROOF = { installationId: 'i', publicKey: 'k', model: 'm', nonce: 'n1', sig: 's' };
const deps = (over: object = {}) => ({
  supported: () => true,
  nonce: jest.fn(async () => ({ ok: true as const, data: { nonce: 'n1', expiresAt: 'x' } })),
  sign: jest.fn(async (_purpose: string, _account: string, nonce: string) => ({ ...PROOF, nonce })),
  ...over,
});
const FOR = { purpose: 'sign_in' as const, account: 'google:117' };

describe('installationProof', () => {
  it('signs the nonce the server gave, for the purpose and the account asked', async () => {
    const d = deps();
    await expect(installationProof(d, FOR)).resolves.toEqual(PROOF);
    expect(d.sign).toHaveBeenCalledWith('sign_in', 'google:117', 'n1');
  });

  it('a build without the module asks the server for nothing', async () => {
    const d = deps({ supported: () => false });
    await expect(installationProof(d, FOR)).resolves.toBeNull();
    expect(d.nonce).not.toHaveBeenCalled();
  });

  it.each([
    ['no nonce', { nonce: async () => ({ ok: false as const, error: 'offline' }) }],
    ['a nonce that is not text', { nonce: async () => ({ ok: true as const, data: { nonce: 7 } }) }],
    ['a key store that failed', { sign: async () => null }],
    ['a throw', { nonce: async () => { throw new Error('x'); } }],
  ])('%s: no proof, no throw', async (_l, over) => {
    await expect(installationProof(deps(over) as never, FOR)).resolves.toBeNull();
  });

  it('a server or key store that never answers does not hold the sign-in', async () => {
    jest.useFakeTimers();
    try {
      let out: unknown = 'waiting';
      void installationProof(deps({ sign: () => new Promise(() => undefined) }) as never, FOR).then((r) => { out = r; });
      await jest.advanceTimersByTimeAsync(PROOF_WAIT_MS - 1);
      expect(out).toBe('waiting');
      await jest.advanceTimersByTimeAsync(1);
      expect(out).toBeNull();
    } finally { jest.useRealTimers(); }
  });
});

describe('googleAccount', () => {
  const token = (claims: unknown) => `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`;

  it('names the account by the id token\'s subject, a name in Hebrew beside it or not', () => {
    expect(googleAccount(token({ sub: '117', name: '\u05d3\u05e0\u05d4 \u05e9\u05e4\u05d9\u05e8\u05d0' }))).toBe('google:117');
  });

  it.each([['no subject', token({ exp: 1 })], ['a subject that is not text', token({ sub: 7 })], ['an empty one', token({ sub: '' })], ['null', token(null)], ['not a JWT', 'tok'], ['not JSON', 'a.b.c']])(
    '%s: null', (_l, t) => { expect(googleAccount(t)).toBeNull(); });
});
