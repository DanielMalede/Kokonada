// MB-886: the root hands the glass Android's window copier (N-15); the design system never reaches the native layer itself. If this
// wiring fell out, every sheet would take the old walk again, and its main-thread stall with it, with nothing else turning red.
import React from 'react';
import { NativeModules, Platform } from 'react-native';
import { act } from '../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../app/ui/__tests__/__fixtures__/harness';
import { FrostCopyHoldProvider } from '../../../design/pg/glass/frostCopyPolicy';
import { PebbleRoot } from '../PebbleRoot';

const NM = NativeModules as Record<string, unknown>;
const os = Platform.OS;
afterEach(() => { delete NM.KokonadaFrost; (Platform as { OS: string }).OS = os; });

describe('the root and the window copier', () => {
  it('hands the native copier to the glass, and it asks the module', async () => {
    (Platform as { OS: string }).OS = 'android';
    const copyWindow = jest.fn(async () => [0]);
    NM.KokonadaFrost = { copyWindow };
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    const given = r.root.findAllByType(FrostCopyHoldProvider);
    expect(given).toHaveLength(1);
    const copier = given[0].props.copier;
    expect(typeof copier).toBe('function');
    await act(async () => { await copier({ x: 0, y: 0, width: 4, height: 4 }, 1, 1); });
    expect(copyWindow).toHaveBeenCalledWith(0, 0, 4, 4, 1, 1);
  });

  // RA-A43: the same function after the root draws again, so an open layer never pictures the screen a second time.
  it('the copier keeps its identity when the root draws again', async () => {
    (Platform as { OS: string }).OS = 'android';
    NM.KokonadaFrost = { copyWindow: jest.fn(async () => [0]) };
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    const before = r.root.findAllByType(FrostCopyHoldProvider)[0].props.copier;
    await act(async () => { h.s().go('you'); });
    await flush();
    const after = r.root.findAllByType(FrostCopyHoldProvider)[0].props.copier;
    expect(typeof before).toBe('function');
    expect(after).toBe(before);
  });

  it('without the module there is no copier, so the glass takes the old way', async () => {
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    expect(r.root.findAllByType(FrostCopyHoldProvider)[0].props.copier).toBeNull();
  });
});
