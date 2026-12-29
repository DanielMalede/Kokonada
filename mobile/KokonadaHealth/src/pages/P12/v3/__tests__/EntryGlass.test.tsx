// UI-1175 on the entry screens: their frame is a plain ScrollView, so a part with no glass that grows by itself is told by the length of the
// scroll, and the plates of the tiles after it follow.
import React from 'react';
import { View } from 'react-native';
import { mount } from '../../../../design/pg/__tests__/__fixtures__/render';
import { GlassPanel } from '../../../../design/pg/glass/GlassPanel';
import { box, display, layoutOf, plates, type Layout } from '../../../../design/pg/glass/__tests__/__fixtures__/layout';
import { ScreenSurface } from '../../../../design/pg/surface/ScreenSurface';
import { EntryFrame } from '../entryKit';

jest.mock('@shopify/react-native-skia', () => require('../../../../design/pg/__tests__/__fixtures__/skiaMock').skiaMock());

const at = (words: number): Layout => ({ content: [null, box(0, 0, 390, 300 + words)], words: ['content', box(24, 120, 342, words)], row: ['content', box(24, 132 + words, 342, 60)], note: ['row', box(0, 0, 342, 60)] });

it('a plain part that grows moves the plate of the note after it', () => {
  const d = display();
  const m = mount(<ScreenSurface screen="signIn" frame={d.frame}><EntryFrame testID="x"><View testID="words" /><View testID="row"><GlassPanel usage="tiles" radius={16} testID="note"><View /></GlassPanel></View></EntryFrame></ScreenSurface>, { blur: true });
  const lay = layoutOf(m);
  lay(at(40));
  d.run();
  expect(plates(m)).toEqual([{ x: 24, y: 172, width: 342, height: 60 }]);
  lay(at(90));
  d.run();
  expect(plates(m)).toEqual([{ x: 24, y: 222, width: 342, height: 60 }]);
});
