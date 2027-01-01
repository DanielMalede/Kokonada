// T-2: where each screen's words stand under the pebble, against the prototype's numbers (an 844 high frame). The room PebbleSpace keeps ends
// `tail` under the pebble and the gap of the container it stands in follows it (read from that container, never assumed), so words start at pebble
// bottom + tail + that gap. These distances were right only
// by the 10 dp the old measurement was short by; they are now stated.
import React from 'react';
import { StyleSheet } from 'react-native';
import { accountMount } from './__fixtures__/accountMount';
import { PebbleSpace } from '../Pebble';
import { layout } from '../../theme/pebble';
import type { Node } from './__fixtures__/rt';
import { YouScreen } from '../../../pages/P9/v3/YouScreen';
import { AboutScreen } from '../../../pages/P9/v3/AboutScreen';
import { DelPendScreen } from '../../../pages/P9/v3/DelPendScreen';
import { AppLockScreen } from '../../../pages/P9/v3/LockScreens';
import { RemoteScreen, TermsNoScreen } from '../../../pages/P9/v3/RemoteScreens';

/** The gap of what lays out the space and what follows it: the nearest styled host view round it, or the list's own content style. */
function gapAround(space: Node): number {
  for (let n = space.parent; n; n = n.parent) {
    const style = n.props.contentContainerStyle ?? (typeof n.type === 'string' ? n.props.style : undefined);
    if (style) return (StyleSheet.flatten(style) as { gap?: number }).gap ?? 0;
  }
  throw new Error('nothing lays the space out');
}

// [screen, the pebble's bottom in the prototype, where the prototype's first words start]
const SCREENS = [
  ['אישי', YouScreen, 128 + 40, 178], // L579
  ['אודות', AboutScreen, 196 + 46, 258], // L631
  ['deletion pending', DelPendScreen, 300 + 84, 410], // L627
  ['the app lock', AppLockScreen, 300 + 84, 410], // L1041
  ['another device', RemoteScreen, 300 + 84, 420], // PLAIN: 400 and 20 of padding (L885, L941)
  ['terms declined', TermsNoScreen, 300 + 84, 420],
] as const;

describe('the room under the pebble, screen by screen', () => {
  it.each(SCREENS)('%s', async (_name, Screen, bottom, wordsAt) => {
    const h = await accountMount();
    const r = await h.mount(<Screen />);
    const space = r.root.findByType(PebbleSpace);
    expect((space.props.tail ?? layout.gap) + gapAround(space)).toBe(wordsAt - bottom);
  });
});

// "אישי": the name stands at 178 and the list's scroll starts at 236 (L579, `.scr top:236`, no padding of its own), 68 under the pebble's 168.
describe('אישי: where the list starts', () => {
  it('236 in the prototype: the room, the account block and the list\'s own top add up to 68 under the pebble', async () => {
    const h = await accountMount();
    h.signIn({ id: 'u1', kind: 'google', email: 'dana@example.com', newPhoneUntil: null });
    const r = await h.mount(<YouScreen />);
    const tail = r.root.findByType(PebbleSpace).props.tail ?? layout.gap;
    const block = r.root.findAll((n) => n.props.testID === 'you-account' && typeof n.type === 'string')[0];
    const list = r.root.findAll((n) => !!n.props.contentContainerStyle)[0];
    const height = (StyleSheet.flatten(block.props.style) as { minHeight?: number }).minHeight ?? 0;
    const top = (StyleSheet.flatten(list.props.contentContainerStyle) as { paddingTop?: number }).paddingTop ?? 0;
    expect(tail + height + top).toBe(236 - (128 + 40));
  });
});
