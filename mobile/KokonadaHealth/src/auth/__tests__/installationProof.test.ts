// The proof a sign-in carries (http.md H-34, H-51): a nonce of the server, signed by this phone's key. Every failure ends in
// a sign-in without it, inside a bounded wait.
import { installationProof, PROOF_WAIT_MS } from '../installationProof';

const PROOF = { installationId: 'i', publicKey: 'k', model: 'm', nonce: 'n1', sig: 's' };
const deps = (over: object = {}) => ({
  supported: () => true,
  nonce: jest.fn(async () => ({ ok: true as const, data: { nonce: 'n1', expiresAt: 'x' } })),
  sign: jest.fn(async (nonce: string) => ({ ...PROOF, nonce })),
  ...over,
});

describe('installationProof', () => {
  it('signs the nonce the server gave', async () => {
    const d = deps();
    await expect(installationProof(d)).resolves.toEqual(PROOF);
    expect(d.sign).toHaveBeenCalledWith('n1');
  });

  it('a build without the module asks the server for nothing', async () => {
    const d = deps({ supported: () => false });
    await expect(installationProof(d)).resolves.toBeNull();
    expect(d.nonce).not.toHaveBeenCalled();
  });

  it.each([
    ['no nonce', { nonce: async () => ({ ok: false as const, error: 'offline' }) }],
    ['a nonce that is not text', { nonce: async () => ({ ok: true as const, data: { nonce: 7 } }) }],
    ['a key store that failed', { sign: async () => null }],
    ['a throw', { nonce: async () => { throw new Error('x'); } }],
  ])('%s: no proof, no throw', async (_l, over) => {
    await expect(installationProof(deps(over) as never)).resolves.toBeNull();
  });

  it('a server or key store that never answers does not hold the sign-in', async () => {
    jest.useFakeTimers();
    try {
      let out: unknown = 'waiting';
      void installationProof(deps({ sign: () => new Promise(() => undefined) }) as never).then((r) => { out = r; });
      await jest.advanceTimersByTimeAsync(PROOF_WAIT_MS - 1);
      expect(out).toBe('waiting');
      await jest.advanceTimersByTimeAsync(1);
      expect(out).toBeNull();
    } finally { jest.useRealTimers(); }
  });
});
