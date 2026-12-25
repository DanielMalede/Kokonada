// H-45 for a session that was already there when the app started: the phone asks for an erase token only while it holds none
// or the one it holds ends soon (the server's lasts 30 days).
import { keepEraseToken } from '../eraseToken';

const NOW = Date.parse('2026-12-24T10:00:00.000Z');
const inDays = (d: number) => new Date(NOW + d * 86_400_000).toISOString();
const run = async (until: string | null, supported = true) => {
  const refresh = jest.fn(async (_accountId: string) => undefined);
  const heldUntil = jest.fn(async () => until);
  await keepEraseToken('acc-1', { supported: () => supported, heldUntil, refresh, now: () => NOW });
  return { refresh, heldUntil };
};

describe('keepEraseToken', () => {
  it.each([['none held', null, 1], ['ended', inDays(-1), 1], ['ends in 14 days', inDays(14), 1], ['fresh', inDays(29), 0], ['unreadable', 'x', 1]])(
    '%s', async (_l, until, times) => {
      const { refresh, heldUntil } = await run(until);
      expect(heldUntil).toHaveBeenCalledWith('acc-1');
      expect(refresh).toHaveBeenCalledTimes(times);
      if (times) expect(refresh).toHaveBeenCalledWith('acc-1');
    });

  it('a build without the outbox asks the server for nothing', async () => {
    expect((await run(null, false)).refresh).not.toHaveBeenCalled();
  });

  it('never throws', async () => {
    const boom = async () => { throw new Error('x'); };
    await expect(keepEraseToken('a', { supported: () => true, heldUntil: boom, refresh: boom, now: () => NOW })).resolves.toBeUndefined();
  });

  it('asked twice at once: the server is asked for one token (a second would replace the one just kept)', async () => {
    const refresh = jest.fn(async () => undefined);
    const d = { supported: () => true, heldUntil: async () => null, refresh, now: () => NOW };
    await Promise.all([keepEraseToken('acc-1', d), keepEraseToken('acc-1', d)]);
    expect(refresh).toHaveBeenCalledTimes(1);
    await keepEraseToken('acc-1', d);
    expect(refresh).toHaveBeenCalledTimes(2);
  });
});
