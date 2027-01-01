// The root's part of the board (prototype session :523, TAB, AV :443): the tab bar's three items each draw their icon over the
// word (tabNow, tabBody, tabArchive, 22 dp), and the corner to "אישי" is the avatar, under the status bar, never a text button
// at the top edge (MB-482). On the board the screen draws the avatar itself; the root draws none there.
import React from 'react';
import { act } from '../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../app/ui/__tests__/__fixtures__/harness';
import { PGGlyph } from '../../../design/pg/components/PGGlyph';
import { Avatar } from '../../../design/pg/components/Orb';
import { SystemInsetsContext } from '../../../design/v2/insets/systemInsets';
import type { Screen } from '../../../state/v3/appStore';
import { avatarLetter } from '../../../pages/P3/v3/PageAvatar';
import { PebbleRoot } from '../PebbleRoot';

const INSETS = { top: 35, bottom: 0, start: 0, end: 0, keyboard: 0 };
async function mountAt(screen: Screen) {
  const h = await harness();
  h.s().go('session');
  const r = await h.mount(<SystemInsetsContext.Provider value={INSETS}><PebbleRoot /></SystemInsetsContext.Provider>);
  await flush();
  await act(() => h.store.setState({ screen }));
  return { h, r };
}
const quietYou = (root: any) => root.findAll((n: any) => n.props.testID === 'quiet' && n.props.label === 'אישי');

describe('the tab bar draws the prototype\'s icons', () => {
  it('now, body and archive, in that order, each 22 dp over its word', async () => {
    const { r } = await mountAt('session');
    // What TalkBack reaches is the host view: Pressable48 and the Pressable inside it both carry the role as props.
    const tabs = r.root.findAll((n: any) => n.props.accessibilityRole === 'tab' && typeof n.type === 'string');
    expect(tabs.length).toBe(3);
    for (const t of tabs) expect(t.props.accessible).not.toBe(false);
    expect(tabs.map((t: any) => t.findAllByType(PGGlyph)[0]?.props.name)).toEqual(['tabNow', 'tabBody', 'tabArchive']);
    for (const t of tabs) expect(t.findAllByType(PGGlyph)[0].props.sizeDp ?? 22).toBe(22);
  });
});

describe('MB-482 the corner to "אישי"', () => {
  it('the board has the screen\'s own avatar and no text button from the root', async () => {
    const { r } = await mountAt('session');
    expect(quietYou(r.root)).toHaveLength(0);
    expect(r.root.findAllByType(Avatar)).toHaveLength(1);
  });
  it('the archive draws one avatar, in its own title row (prototype archive :577, AV), labelled "האזור האישי", with the account\'s letter', async () => {
    const { h, r } = await mountAt('archive');
    expect(quietYou(r.root)).toHaveLength(0);
    expect(r.root.findAll((n: any) => n.props.testID === 'root-you')).toHaveLength(0);
    const avatars = r.root.findAllByType(Avatar);
    expect(avatars).toHaveLength(1);
    const title = r.root.findAll((n: any) => n.props.testID === 'archive-title' && typeof n.type === 'string')[0];
    expect(title.findAllByType(Avatar)).toHaveLength(1);
    expect(avatars[0].props.accessibilityLabel).toBe('האזור האישי');
    expect(avatars[0].props.initial).toBe(avatarLetter(h.s().session?.email ?? null, 'he'));
  });
});
