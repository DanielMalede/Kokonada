// P2 genesis, the states of a build that does not simply play (prototype V.genesis L979-L982): the slow line under the build
// with its two ways out, the failure by its reason (the line dropped: no "try again", the set waits; busy; too long), and
// "הסט מוכן." for a set that was built while the person was elsewhere, which plays only on "לנגן". Each comes in with the
// prototype's .enter (the screen's entrance, from below).
import React from 'react';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { flush, harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { EnterView } from '../../../../design/pg/motion/Enter';
import { GenesisScreen } from '../GenesisScreen';

const labelled = (root: any, label: string) => root.findAll((n: any) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const entering = (root: any, id: string) => root.findAllByType(EnterView).filter((e: any) => e.findAll((n: any) => n.props.testID === id).length > 0);

async function mountWith(state: (s: any) => Record<string, unknown>) {
  const h = await harness();
  await act(() => h.store.setState({ screen: 'genesis', ...state(h.s()) } as never));
  const r = await h.mount(<GenesisScreen />);
  return { h, r };
}
const failed = (failure: string) => (s: any) => ({ set: { ...s.set, phase: 'failed', failure } });

describe('the slow line', () => {
  it('under the build, "זה לוקח יותר זמן מהרגיל." with "לשמור בלי מוזיקה" and "חזרה ללוח", entering', async () => {
    const { h, r } = await mountWith((s) => ({ set: { ...s.set, phase: 'building' }, genSlow: true }));
    expect(host(r.root, 'genesis-slow')).toHaveLength(1);
    expect(texts(host(r.root, 'genesis-slow')[0])).toContain('זה לוקח יותר זמן מהרגיל.');
    expect(labelled(host(r.root, 'genesis-slow')[0], 'לשמור בלי מוזיקה').length).toBeGreaterThan(0);
    expect(entering(r.root, 'genesis-slow').length).toBeGreaterThan(0);
    await act(async () => { labelled(r.root, 'חזרה ללוח')[0].props.onPress(); });
    expect(h.s().screen).toBe('session');
  });
  it('none while the build is on time', async () => {
    const { r } = await mountWith((s) => ({ set: { ...s.set, phase: 'building' }, genSlow: false }));
    expect(host(r.root, 'genesis-slow')).toHaveLength(0);
  });
});

describe('the failure by its reason', () => {
  it('the line dropped: its words, no "לנסות שוב", the two ways on', async () => {
    const { r } = await mountWith(failed('offline'));
    const all = texts(r.root);
    expect(all).toContain('החיבור נותק באמצע.');
    expect(all).toContain('הנקודות שסימנת שמורות. כשהחיבור יחזור נבנה את הסט, והוא יחכה לך.');
    expect(labelled(r.root, 'לנסות שוב')).toHaveLength(0);
    expect(labelled(r.root, 'לשמור בלי מוזיקה').length).toBeGreaterThan(0);
    expect(labelled(r.root, 'חזרה ללוח').length).toBeGreaterThan(0);
    expect(entering(r.root, 'genesis-failed').length).toBeGreaterThan(0);
  });
  it('busy: its words, and "לנסות שוב" stays', async () => {
    const { r } = await mountWith(failed('busy'));
    expect(texts(r.root)).toContain('אי אפשר לבנות את הסט כרגע.');
    expect(texts(r.root)).toContain('ננסה שוב לבד עוד מעט. הנקודות שסימנת שמורות.');
    expect(labelled(r.root, 'לנסות שוב').length).toBeGreaterThan(0);
  });
  it('too long: its words, "לנסות שוב" retries', async () => {
    // The real path: the server answers TIMEOUT to a board with points, then builds on the retry (a retry with no points
    // would be refused by the server too, which is not what this pins).
    const h = await harness({ failBuild: 'TIMEOUT' });
    h.s().tapPlate({ x: 0.2, y: 0.2 });
    const r = await h.mount(<GenesisScreen />);
    await act(() => h.s().makeSet());
    await flush();
    expect(h.s().set.failure).toBe('timeout');
    expect(texts(r.root)).toContain('זה לקח יותר מדי זמן.');
    expect(texts(r.root)).toContain('הנקודות שסימנת שמורות. אפשר לנסות שוב.');
    h.srv.opts.failBuild = null;
    await act(async () => { labelled(r.root, 'לנסות שוב')[0].props.onPress(); });
    await flush();
    expect(h.s().set.phase).not.toBe('failed');
  });
});

describe('"הסט מוכן."', () => {
  it('a set that waits: its line, "לנגן" and "חזרה ללוח"; nothing plays before the press', async () => {
    const { h, r } = await mountWith((s) => ({ set: { ...s.set, phase: 'ready', setId: 'set-1' }, genReady: true }));
    const ready = host(r.root, 'genesis-ready');
    expect(ready).toHaveLength(1);
    expect(texts(ready[0])).toContain('הסט מוכן.');
    expect(texts(ready[0])).toContain('הוא נבנה בזמן שהיית באפליקציה אחרת, אז הוא מחכה לך.');
    expect(entering(r.root, 'genesis-ready').length).toBeGreaterThan(0);
    expect(h.s().set.phase).toBe('ready');
    expect(labelled(r.root, 'חזרה ללוח').length).toBeGreaterThan(0);
    await act(async () => { labelled(r.root, 'לנגן')[0].props.onPress(); });
    expect(h.s().genReady).toBe(false);
  });
});
