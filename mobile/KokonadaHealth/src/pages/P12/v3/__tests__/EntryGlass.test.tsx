// UI-1175 on the entry screens: their frame is a plain ScrollView, so a part with no glass that grows by itself is told by the length of the
// scroll, and the plates of the tiles after it follow.
import React from 'react';
import { View } from 'react-native';
import { byTestId, mount } from '../../../../design/pg/__tests__/__fixtures__/render';
import { GlassPanel } from '../../../../design/pg/glass/GlassPanel';
import { box, display, layoutOf, plates, type Layout } from '../../../../design/pg/glass/__tests__/__fixtures__/layout';
import { ScreenSurface } from '../../../../design/pg/surface/ScreenSurface';
import { EntryFrame } from '../entryKit';

jest.mock('@shopify/react-native-skia', () => require('../../../../design/pg/__tests__/__fixtures__/skiaMock').skiaMock());

/** `content`: the scroll's content; `parts`: what holds the page's own parts, as high as they are. */
const at = (words: number, content = 300 + words): Layout => ({ content: [null, box(0, 0, 390, content)], 'entry-parts': ['content', box(24, 0, 342, 192 + words)], words: ['entry-parts', box(0, 120, 342, words)], row: ['entry-parts', box(0, 132 + words, 342, 60)], note: ['row', box(0, 0, 342, 60)] });
const VIEWPORT = 800;

it.each([['longer than the screen', undefined], ['that fits the screen: its content stays as high as the viewport (UI-1176)', VIEWPORT]] as const)('a plain part that grows moves the plate of the note after it, on a page %s', (_name, held) => {
  const d = display();
  const m = mount(<ScreenSurface screen="signIn" frame={d.frame}><EntryFrame testID="x"><View testID="words" /><View testID="row"><GlassPanel usage="tiles" radius={16} testID="note"><View /></GlassPanel></View></EntryFrame></ScreenSurface>, { blur: true });
  const lay = layoutOf(m);
  lay(at(40, held));
  d.run();
  expect(plates(m)).toEqual([{ x: 24, y: 172, width: 342, height: 60 }]);
  lay(at(90, held));
  d.run();
  expect(plates(m)).toEqual([{ x: 24, y: 222, width: 342, height: 60 }]);
});

it('what holds the parts has no style of its own: they stand as they would in the scroll itself', () => {
  const m = mount(<ScreenSurface screen="signIn"><EntryFrame testID="x"><View testID="words" /></EntryFrame></ScreenSurface>);
  expect(byTestId(m.root, 'entry-parts').props.style).toBeUndefined();
});
