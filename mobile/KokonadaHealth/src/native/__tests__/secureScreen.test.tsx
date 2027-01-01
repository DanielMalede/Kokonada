// SP-2 (contract N-03): the vault, the moment sheet, the body screen, the export and the consent record are hidden
// from recents, recording and casting while shown. One hook counts its users, so one screen leaving does not clear the
// flag for another that is still up. The window flag is the real facade over the stateful fake of the native module.
import React from 'react';
import { Platform } from 'react-native';
import { act, render } from '../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../app/ui/__tests__/__fixtures__/harness';
import { fakeSecure, install, uninstallAll } from './__fixtures__/fakes';
import { useSecureScreen } from '../secureScreen';
import { VaultScreen } from '../../pages/P9/v3/VaultScreen';
import { BodyScreen } from '../../pages/P7/v3/BodyScreen';
import { ConsentScreen } from '../../pages/P5/v3/ConsentScreen';
import { ExpSheet } from '../../pages/P9/v3/ExportSheets';
import { MomentSheet } from '../../pages/P8/v3/MomentSheet';

function Probe() { useSecureScreen(); return null; }

beforeEach(() => { (Platform as any).OS = 'android'; });
afterEach(() => { uninstallAll(); (Platform as any).OS = 'ios'; });

describe('useSecureScreen', () => {
  it('turns the window flag on while one screen is up and off when it leaves', async () => {
    const { mod, s } = fakeSecure();
    install('KokonadaSecure', mod);
    const r = await render(<Probe />);
    expect(s.secure).toBe(true);
    await act(() => r.unmount());
    expect(s.secure).toBe(false);
  });

  it('counts its users: one leaving does not clear it for the other that is still up', async () => {
    const { mod, s } = fakeSecure();
    install('KokonadaSecure', mod);
    const a = await render(<Probe />);
    const b = await render(<Probe />);
    expect(s.secure).toBe(true);
    await act(() => a.unmount());
    expect(s.secure).toBe(true);
    await act(() => b.unmount());
    expect(s.secure).toBe(false);
  });

  it('turns on again for a later screen after all have left', async () => {
    const { mod, s } = fakeSecure();
    install('KokonadaSecure', mod);
    const a = await render(<Probe />);
    await act(() => a.unmount());
    const b = await render(<Probe />);
    expect(s.secure).toBe(true);
    await act(() => b.unmount());
    expect(s.secure).toBe(false);
  });

  it('does nothing and never throws without the native module', async () => {
    const r = await render(<Probe />);
    await act(() => r.unmount());
  });
});

describe('the five named surfaces', () => {
  const surfaces: Array<[string, () => React.ReactElement]> = [
    ['the vault', () => <VaultScreen />],
    ['the body screen', () => <BodyScreen />],
    ['the consent record', () => <ConsentScreen />],
    ['the export', () => <ExpSheet />],
    ['the moment sheet', () => <MomentSheet momentId="m1" />],
  ];

  it.each(surfaces)('%s is hidden while shown and released when it leaves', async (_name, el) => {
    const { mod, s } = fakeSecure();
    install('KokonadaSecure', mod);
    const h = await harness({ granted: true });
    const r = await h.mount(el());
    await flush();
    expect(s.secure).toBe(true);
    await act(() => r.unmount());
    expect(s.secure).toBe(false);
  });

  it('two of them overlapping stay hidden until the last one leaves', async () => {
    const { mod, s } = fakeSecure();
    install('KokonadaSecure', mod);
    const h = await harness({ granted: true });
    const a = await h.mount(<BodyScreen />);
    const b = await h.mount(<ExpSheet />);
    await flush();
    await act(() => a.unmount());
    expect(s.secure).toBe(true);
    await act(() => b.unmount());
    expect(s.secure).toBe(false);
  });
});
