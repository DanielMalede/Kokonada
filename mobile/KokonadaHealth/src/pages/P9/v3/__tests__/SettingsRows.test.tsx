// The settings switch row draws track 1's toggle (components.toggle: 46 by 28, a 22dp thumb, the neutral toggle colours of
// the theme), so the switch looks the same as the Pebble & Glass toggle and carries no size of its own.
import React from 'react';
import { StyleSheet } from 'react-native';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PEBBLE } from '../../../../design/pg/tokens/pebble.generated';
import { rgbaString } from '../../../../design/pg/color/colour';
import { ToggleRow } from '../SettingsRows';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string')[0];

describe('ToggleRow', () => {
  it.each([true, false])('on=%s: the track and thumb are the toggle tokens', async (on) => {
    const h = await harness();
    const r = await h.mount(<ToggleRow title="תזכורת" on={on} onPress={() => {}} testID="row" />);
    const T = PEBBLE.components.toggle;
    const tk = PEBBLE.themes.night.toggle;
    const track = StyleSheet.flatten(host(r.root, 'row.track').props.style);
    const thumb = StyleSheet.flatten(host(r.root, 'row.thumb').props.style);
    expect([track.width, track.height]).toEqual([T.widthDp, T.heightDp]);
    expect([thumb.width, thumb.height]).toEqual([T.thumbDp, T.thumbDp]);
    expect(track.backgroundColor).toBe(rgbaString(on ? tk.trackOn : tk.trackOff));
    expect(thumb.backgroundColor).toBe(rgbaString(on ? tk.thumbOn : tk.thumbOff));
    expect(host(r.root, 'row').props.accessibilityState).toEqual({ checked: on, disabled: false });
  });
});
