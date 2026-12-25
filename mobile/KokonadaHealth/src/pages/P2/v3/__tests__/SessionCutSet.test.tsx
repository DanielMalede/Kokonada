// MB-600: the app ended while a set was playing. The prototype's line ("the set kept playing as it was built", L929) is not true
// then: the set's queue lives in the app. The board says what is: the set does not go on past the song that was playing.
import React from 'react';
import { act, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SessionScreen } from '../SessionScreen';

const board = async (fields: Record<string, unknown>) => {
  const h = await harness();
  const r = await h.mount(<SessionScreen />);
  await act(() => h.store.setState(fields as never));
  return r;
};
const ANDROID = 'Android עצר את Kokonada ברקע, אז הסט לא ממשיך אחרי השיר שהתנגן.';
const CRASH = 'Kokonada נסגרה בגלל תקלה, אז הסט לא ממשיך אחרי השיר שהתנגן.';

it('stopped by Android: its line, with the way to the battery setting', async () => {
  const r = await board({ bgKilled: 'system' });
  expect(texts(r.root)).toContain(ANDROID);
  expect(texts(r.root)).not.toContain('המשיך לנגן');
  expect(byTestId(r.root, 'board-battery')).toHaveLength(1);
});
it('a crash: its own line, and no battery button', async () => {
  const r = await board({ bgKilled: 'crash' });
  expect(texts(r.root)).toContain(CRASH);
  expect(byTestId(r.root, 'board-battery')).toHaveLength(0);
});
it('a line about now comes first; with nothing to say there is no banner', async () => {
  expect(texts((await board({ bgKilled: 'system', serverDown: true })).root)).not.toContain(ANDROID);
  for (const line of [ANDROID, CRASH]) expect(texts((await board({})).root)).not.toContain(line);
});
