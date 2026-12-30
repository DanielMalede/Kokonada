// T-2: where each screen's words stand under the pebble, against the prototype's numbers (an 844 high frame). The room PebbleSpace keeps ends
// `tail` under the pebble and the page's own 12 dp gap follows it, so words start at pebble bottom + tail + gap. These distances were right only
// by the 10 dp the old measurement was short by; they are now stated.
import React from 'react';
import { harness } from './__fixtures__/harness';
import { accountMount } from './__fixtures__/accountMount';
import { PebbleSpace } from '../Pebble';
import { layout } from '../../theme/pebble';
import { YouScreen } from '../../../pages/P9/v3/YouScreen';
import { AboutScreen } from '../../../pages/P9/v3/AboutScreen';
import { DelPendScreen } from '../../../pages/P9/v3/DelPendScreen';
import { AppLockScreen } from '../../../pages/P9/v3/LockScreens';
import { RemoteScreen, TermsNoScreen } from '../../../pages/P9/v3/RemoteScreens';

const GAP = layout.gap;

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
    const tail = r.root.findByType(PebbleSpace).props.tail ?? GAP;
    expect(tail + GAP).toBe(wordsAt - bottom);
  });
});
