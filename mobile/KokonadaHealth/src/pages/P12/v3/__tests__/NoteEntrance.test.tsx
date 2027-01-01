// A note that comes later (the sign-in error, the age end note, a form's refusal) enters like a block of the screen: it fades
// and rises as a screen does, and one already there at the start joins the screen's own entrance instead of rising twice.
import React from 'react';
import { StyleSheet } from 'react-native';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { Entrance, EnterView } from '../../../../design/pg/motion/Enter';
import { GlassNote } from '../entryKit';

/** How the note's own entrance stands in its first frame. */
const first = (r: { root: any }) => StyleSheet.flatten(r.root.findAll((x: any) => x.props.testID === 'enter-block' && typeof x.type === 'string')[0].props.style);

describe('a glass note', () => {
  it('alone: it enters (a duration, a rise)', async () => {
    const h = await harness();
    const r = await h.mount(<GlassNote testID="n" text="שגיאה" />);
    const e = r.root.findAllByType(Entrance).filter((x) => x.props.testID === 'enter-block');
    expect(e).toHaveLength(1);
    expect(e[0].props.durationMs).toBeGreaterThan(0);
    expect(e[0].props.joins).toBe(true);
  });
  it('inside a screen that is entering it joins, and does not rise a second time', async () => {
    const h = await harness();
    const joined = await h.mount(<EnterView><GlassNote testID="n" text="שגיאה" /></EnterView>);
    expect(first(joined)).toMatchObject({ opacity: 1, transform: [{ translateY: 0 }] }); // it stands in the screen's own rise
    const alone = await h.mount(<GlassNote testID="n" text="שגיאה" />);
    // Alone it comes in by itself: its first frame is one frame into the curve (T-6), faint and still low.
    expect(first(alone).opacity).toBeGreaterThan(0);
    expect(first(alone).opacity).toBeLessThan(0.2);
    expect(first(alone).transform[0].translateY).toBeGreaterThan(8);
  });
});
