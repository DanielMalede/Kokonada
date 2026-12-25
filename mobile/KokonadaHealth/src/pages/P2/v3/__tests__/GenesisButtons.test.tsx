// L2 F3 (prototype :534, :980-982: every button of the failure, of "הסט מוכן." and of the slow line is `cta gs`, 50 high, 16/500): the glass
// buttons that stand beside the main button are the cta size, not the 40 high pills a GlassButton falls to without one.
import React from 'react';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { GlassButton } from '../../../../app/ui/primitives';
import { GenesisScreen } from '../GenesisScreen';

async function mountWith(state: (s: any) => Record<string, unknown>) {
  const h = await harness();
  await act(() => h.store.setState({ screen: 'genesis', ...state(h.s()) } as never));
  const r = await h.mount(<GenesisScreen />);
  return r;
}
const sizes = (r: any) => r.root.findAllByType(GlassButton).map((b: any) => [b.props.label, b.props.size]);

describe('the glass buttons of genesis are the cta size', () => {
  it('the failure: every action of the pairs, with a last set, an orphan set and Spotify asleep', async () => {
    const r = await mountWith((s) => ({ set: { ...s.set, phase: 'failed', failure: 'already_playing' }, orphanSet: true, lastSetMomentId: 'm1' }));
    const all = sizes(r);
    expect(all.map(([label]: [string]) => label)).toEqual(expect.arrayContaining(['לשמור בלי מוזיקה', 'חזרה ללוח', 'לסיים את הסט הקודם', 'לנגן את הסט האחרון']));
    for (const [label, size] of all) expect([label, size]).toEqual([label, 'cta']);
  });
  it('the failure with no provider: "open Spotify" stands in the same row, the same size', async () => {
    const r = await mountWith((s) => ({ set: { ...s.set, phase: 'failed', failure: 'no_provider' } }));
    expect(sizes(r).length).toBeGreaterThanOrEqual(3);
    for (const [label, size] of sizes(r)) expect([label, size]).toEqual([label, 'cta']);
  });
  it('"הסט מוכן.": the glass button beside "לנגן"', async () => {
    const r = await mountWith((s) => ({ set: { ...s.set, phase: 'ready', setId: 'set-1' }, genReady: true }));
    expect(sizes(r)).toEqual([['חזרה ללוח', 'cta']]);
  });
  it('the slow line: both ways out', async () => {
    const r = await mountWith((s) => ({ set: { ...s.set, phase: 'building' }, genSlow: true }));
    expect(sizes(r)).toEqual([['לשמור בלי מוזיקה', 'cta'], ['חזרה ללוח', 'cta']]);
  });
});
