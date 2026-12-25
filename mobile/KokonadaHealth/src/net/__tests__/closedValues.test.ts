// SA-V2NT-8 (MB-542): a value sent in `activity` or `contextKey` is admitted against its closed list at the point of
// sending, not only by the TypeScript type. Both were free strings in the store, so typed words put there left the phone.
import { admitContextKey, admitTimeZone, CONTEXT_KEYS } from '../closedValues';
import { MomentsApi } from '../momentsApi';
import { SetClient } from '../setClient';

const WORDS = 'my private words';

describe('admitContextKey', () => {
  it('keeps exactly the keys the app offers', () => {
    for (const k of CONTEXT_KEYS) expect(admitContextKey(k)).toBe(k);
    expect([...CONTEXT_KEYS].sort()).toEqual(['commuting', 'resting', 'running', 'walking', 'workout']);
  });
  it.each([[WORDS], [''], ['Running'], [' running'], ['working'], ['winding down'], [null], [undefined], [3], [{}], [['running']]])('drops %p', (v) => {
    expect(admitContextKey(v)).toBeNull();
  });
});

describe('admitTimeZone (MB-602)', () => {
  it.each([['Asia/Jerusalem'], ['America/Argentina/Buenos_Aires'], ['UTC'], ['Etc/GMT+3']])('keeps %p', (z) => expect(admitTimeZone(z)).toBe(z));
  it.each([[WORDS], [''], ['+03:00'], ['31.77,35.21'], ['A'.repeat(70)], [null], [undefined], [180], [{}]])('drops %p', (z) => expect(admitTimeZone(z)).toBeNull());
});

describe('the clients admit at the point of sending', () => {
  it('a zone goes out with a set and a note; words in its place, or none, send no key at all', async () => {
    const sent: any[] = [];
    const socket = { emit: () => {}, emitWithAck: (_e: string, p: unknown) => { sent.push(p); return Promise.resolve({ ok: true, setId: 's1' }); } };
    const http = { request: async (_m: string, _p: string, body?: unknown) => { sent.push(body); return { ok: true as const, data: { momentId: 'm1' } }; } };
    for (const tz of ['Asia/Jerusalem', WORDS, undefined]) {
      await new SetClient(socket as never).start({ source: { kind: 'next' }, planVersion: 1, taps: [], contextKey: null, lang: 'he', tz });
      await new MomentsApi(http as never).saveNote({ taps: [], contextKey: null, tz });
    }
    expect(sent.map((p) => ('tz' in p ? p.tz : 'absent'))).toEqual(['Asia/Jerusalem', 'Asia/Jerusalem', 'absent', 'absent', 'absent', 'absent']);
  });

  it('MomentsApi.saveNote sends null for a contextKey that is not on the list, and the key for one that is', async () => {
    const sent: any[] = [];
    const http = { request: async (_m: string, _p: string, body?: unknown) => { sent.push(body); return { ok: true as const, data: { momentId: 'm1' } }; } };
    const api = new MomentsApi(http as never);
    await api.saveNote({ taps: [], contextKey: WORDS as never });
    await api.saveNote({ taps: [], contextKey: 'walking' });
    await api.saveNote({ taps: [], contextKey: null });
    expect(sent.map((b) => b.contextKey)).toEqual([null, 'walking', null]);
    expect(JSON.stringify(sent)).not.toContain('private');
  });

  it('SetClient.start sends null for a contextKey that is not on the list', async () => {
    const emitted: any[] = [];
    const socket = {
      emit: () => {},
      emitWithAck: (_e: string, p: unknown, _t: number) => { emitted.push(p); return Promise.resolve({ ok: true, v: 3, setId: 's1' }); },
    };
    const client = new SetClient(socket as never);
    await client.start({ source: { kind: 'next' }, planVersion: 1, taps: [], contextKey: WORDS as never, lang: 'he' } as never).catch(() => undefined);
    await client.start({ source: { kind: 'next' }, planVersion: 1, taps: [], contextKey: 'resting', lang: 'he' } as never).catch(() => undefined);
    expect(emitted.map((p) => p.contextKey)).toEqual([null, 'resting']);
  });
});
