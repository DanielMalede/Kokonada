// UI-1004 (LOOK-1 finding 11): the board's two text links are underlined (.link :114; "ביטול" :532, "לקריאה ולאישור" :637),
// and the closed-words tile is a .tile (:58): radius 20, 13 by 15 inside.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { QuietButton } from '../../../../design/pg/components/Buttons';
import { GlassPanel } from '../../../../design/pg/glass/GlassPanel';
import { ContextSheet } from '../BoardSheets';
import { PEBBLE } from '../../../../design/pg/tokens/pebble.generated';
import { SessionScreen } from '../SessionScreen';

const quiet = (root: any, id: string) => root.findAllByType(QuietButton).filter((n: any) => n.props.testID === id)[0];

describe('the board\'s links and the closed-words tile', () => {
  it('"ביטול" under "ואיך עכשיו?" is underlined', async () => {
    const h = await harness();
    const r = await h.mount(<SessionScreen />);
    await act(() => h.store.setState({ afterMode: true } as never));
    expect(quiet(r.root, 'session-after-cancel').props.underline).toBe(true);
  });
  it('the closed words: a .tile with its link underlined', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'context' } as never);
    const r = await h.mount(<ContextSheet />);
    expect(quiet(r.root, 'words-consent').props.underline).toBe(true);
    const tile = r.root.findAllByType(GlassPanel).filter((n: any) => n.props.testID === 'words-closed')[0];
    // .tile (:58): radius 20, 13 by 15 inside, as the tokens carry them.
    expect(tile.props.radius).toBe(PEBBLE.radius.tile);
    expect(StyleSheet.flatten(tile.props.style)).toMatchObject({ paddingVertical: PEBBLE.spacing.tile.padYDp, paddingHorizontal: PEBBLE.spacing.tile.padXDp });
  });
});
