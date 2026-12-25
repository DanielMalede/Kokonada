// SC-session-55 (prototype :522 ho/hs, staleSet): after a set that has ended the board says when it was from and asks again.
import React from 'react';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SessionScreen } from '../SessionScreen';
import { staleSetAt, hhmm } from '../boardStatus';

const moment = (id: string, createdAt: string) => ({ momentId: id, kind: 'set', createdAt, endedAt: createdAt, taps: [], contextKey: null, plan: null, answers: {} } as any);

describe('staleSetAt', () => {
  it('is the start of the set that ended, as HH:MM', () => {
    const iso = new Date(2026, 11, 24, 12, 5).toISOString();
    expect(hhmm(iso)).toBe('12:05');
    expect(staleSetAt({ set: { phase: 'ended', momentId: 'm1' }, lastSetMomentId: null, moments: { state: 'list', items: [moment('m1', iso)] } } as any)).toBe('12:05');
  });
  it('is the set\'s own start first, with or without its row', () => {
    const own = new Date(2026, 11, 24, 12, 5).toISOString();
    const row = new Date(2026, 11, 24, 12, 7).toISOString();
    const st = (items: any[]) => ({ set: { phase: 'ended', momentId: 'm1', startedAt: own }, lastSetMomentId: null, moments: { state: 'list', items } } as any);
    expect(staleSetAt(st([]))).toBe('12:05');
    expect(staleSetAt(st([moment('m1', row)]))).toBe('12:05');
  });
  it('is null while a set plays, before any, or when its row is not known', () => {
    const iso = new Date(2026, 11, 24, 9, 0).toISOString();
    const st = (phase: string, items: any[], id: string | null = 'm1') => ({ set: { phase, momentId: id }, lastSetMomentId: null, moments: { state: 'list', items } } as any);
    expect(staleSetAt(st('playing', [moment('m1', iso)]))).toBeNull();
    expect(staleSetAt(st('idle', [moment('m1', iso)]))).toBeNull();
    expect(staleSetAt(st('ended', []))).toBeNull();
    expect(staleSetAt(st('ended', [moment('m1', 'not a date')]))).toBeNull();
  });
});

describe('the board after a finished set', () => {
  it('title "הסט מ־12:05 הסתיים." and "מה ההרגשה עכשיו?"; a tap takes it over', async () => {
    const h = await harness();
    const iso = new Date(2026, 11, 24, 12, 5).toISOString();
    const r = await h.mount(<SessionScreen />);
    await act(() => h.store.setState({ firstRun: false, set: { ...h.s().set, phase: 'ended', momentId: 'm1' }, moments: { state: 'list', items: [moment('m1', iso)] } }));
    expect(texts(r.root)).toContain('הסט מ־12:05 הסתיים.');
    expect(texts(r.root)).toContain('מה ההרגשה עכשיו?');
    await act(() => h.store.setState({ taps: [{ x: 0.5, y: 0.5, at: 1 } as any] }));
    expect(texts(r.root)).not.toContain('הסט מ־12:05 הסתיים.');
  });
});
