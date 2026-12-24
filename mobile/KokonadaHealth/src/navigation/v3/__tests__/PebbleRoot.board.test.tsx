// The root's part of the board (prototype session :523, TAB, AV :443): the tab bar's three items each draw their icon over the
// word (tabNow, tabBody, tabArchive, 22 dp), and the corner to "אישי" is the avatar, under the status bar, never a text button
// at the top edge (MB-482). On the board the screen draws the avatar itself; the root draws none there.
import React from 'react';
import { StyleSheet } from 'react-native';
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
  it('the archive\'s avatar is at the prototype\'s 58 (8 under a taller status bar), 22 in from the end side', async () => {
    const { r } = await mountAt('archive');
    expect(quietYou(r.root)).toHaveLength(0);
    const corner = r.root.findAll((n: any) => n.props.testID === 'root-you' && typeof n.type === 'string')[0];
    const s = StyleSheet.flatten(corner.props.style);
    expect({ top: s.top, end: s.end }).toEqual({ top: 58, end: 22 });
  });
  it('the archive\'s avatar carries the account\'s letter (AV :443), never a blank orb', async () => {
    const { h, r } = await mountAt('archive');
    const letter = avatarLetter(h.s().session?.email ?? null, 'he');
    expect(letter).not.toBe('');
    expect(r.root.findAllByType(Avatar).map((n: any) => n.props.initial)).toEqual([letter]);
  });
});
