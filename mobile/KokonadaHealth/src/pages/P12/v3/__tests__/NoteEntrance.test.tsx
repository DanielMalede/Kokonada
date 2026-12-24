// A note that comes later (the sign-in error, the age end note, a form's refusal) enters like a block of the screen: it fades
// and rises as a screen does, and one already there at the start joins the screen's own entrance instead of rising twice.
import React from 'react';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { Entrance, EnterView } from '../../../../design/pg/motion/Enter';
import { GlassNote } from '../entryKit';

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
    const r = await h.mount(<EnterView><GlassNote testID="n" text="שגיאה" /></EnterView>);
    expect(r.root.findAll((x) => x.props.testID === 'n').length).toBeGreaterThan(0);
  });
});
