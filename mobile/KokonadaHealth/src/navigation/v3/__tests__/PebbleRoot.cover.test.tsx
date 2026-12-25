// SP-5: while the app is covered (it left the foreground with a set or an account on), one plain full-screen view in the
// theme's ground stands over everything (sheets, toast, offline bar): no words, no fade, hidden from TalkBack.
import React from 'react';
import { act } from '../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../PebbleRoot';

const hosts = (root: any) => root.findAll((n: any) => typeof n.type === 'string');
const cover = (root: any) => hosts(root).filter((n: any) => n.props.testID === 'app-cover');

describe('the app cover at the root', () => {
  it('covered: one plain view over everything, wordless and hidden from TalkBack', async () => {
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    await act(() => h.store.setState({ covered: true } as never));
    const c = cover(r.root);
    expect(c).toHaveLength(1);
    expect(c[0].props.importantForAccessibility).toBe('no-hide-descendants');
    expect(c[0].props.accessibilityElementsHidden).toBe(true);
    expect(c[0].findAll((n: any) => n.type === 'Text' || typeof n.props.children === 'string')).toHaveLength(0);
    // Drawn last of all, so it stands over the sheets, the toast and the offline bar.
    const all = hosts(r.root);
    const at = all.indexOf(c[0]);
    expect(all.slice(at + 1).filter((n: any) => !c[0].findAll((d: any) => d === n).length)).toHaveLength(0);
  });
  it('not covered: nothing of it is drawn', async () => {
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    expect(cover(r.root)).toHaveLength(0);
  });
});
