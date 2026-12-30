// T-1 (phone, 30 Dec): every layer with a scrim sets off with it, in one turn, and nothing darkens while the layer waits for its glass.
import React from 'react';
import { Animated, Text } from 'react-native';
import { act } from 'react-test-renderer';
import { byTestId, mount } from '../../../design/pg/__tests__/__fixtures__/render';
import { ErasureDialog as DesignDialog } from '../../../design/pg/components/ErasureDialog';
import { Sheet as DesignSheet } from '../../../design/pg/components/Sheet';
import { FROST_CEILING_MS } from '../../../design/pg/glass/frostFirst';
import { GlassSinkContext, type GlassSink } from '../../../design/pg/glass/GlassPanel';
import { Dialog } from '../forms';
import { Sheet, SystemSheet, UiProvider } from '../primitives';

jest.mock('@shopify/react-native-skia', () => ({ ...require('../../../design/pg/__tests__/__fixtures__/skiaMock').skiaMock(), makeImageFromView: () => new Promise(() => undefined) }));
const noop = () => undefined;
const sink: GlassSink = { set: () => true, remove: noop, origin: () => ({ x: 0, y: 0 }), backdrop: () => ({ name: 'screen' }) as never };

const LAYERS: [string, number, boolean, () => React.ReactElement][] = [
  ['the app\'s sheet', 380, true, () => <Sheet onClose={noop}><Text>a</Text></Sheet>],
  ['the design system\'s sheet', 380, true, () => <DesignSheet visible onClose={noop}><Text>a</Text></DesignSheet>],
  ['a drawing of Android\'s own sheet', 380, false, () => <SystemSheet note="n" title="t" actions={[]} />],
  ['a dialog', 300, true, () => <Dialog onClose={noop}><Text>a</Text></Dialog>],
  ['an erasure dialog', 300, true, () => <DesignDialog title="t" lines={[]} cancelLabel="ביטול" confirmLabel="למחוק" onCancel={noop} onConfirm={noop} />],
];

describe.each(LAYERS)('%s', (_name, ms, waits, el) => {
  let timing: jest.SpyInstance;
  beforeEach(() => { jest.useFakeTimers(); timing = jest.spyOn(Animated, 'timing'); });
  afterEach(() => { timing.mockRestore(); jest.useRealTimers(); });

  it('and its scrim start in the same turn, once each', () => {
    const m = mount(<UiProvider theme="night" lang="he"><GlassSinkContext.Provider value={sink}>{el()}</GlassSinkContext.Provider></UiProvider>, { blur: true });
    expect(timing).not.toHaveBeenCalled();
    if (ms === 380) act(() => byTestId(m.root, 'sheet-body').props.onLayout({ nativeEvent: { layout: { height: 240 } } }));
    if (waits) {
      expect(timing).not.toHaveBeenCalled();
      act(() => { jest.advanceTimersByTime(FROST_CEILING_MS); });
    }
    expect(timing.mock.calls.map((c) => c[1].duration)).toEqual([300, ms]);
    expect(timing.mock.calls.map((c) => c[1].delay)).toEqual([0, 0]);
  });
});
