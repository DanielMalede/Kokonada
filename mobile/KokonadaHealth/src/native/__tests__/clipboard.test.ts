// MB-787: the clipboard door writes only, and says who tells the person: this app, or Android itself.
import { NativeModules, Platform } from 'react-native';
import * as Clipboard from '../clipboard';

const NM = NativeModules as Record<string, unknown>;
const os = Platform.OS;
beforeEach(() => { (Platform as { OS: string }).OS = 'android'; });
afterEach(() => { delete NM.KokonadaClipboard; (Platform as { OS: string }).OS = os; });

/** The phone's clipboard: one text, replaced by each copy. */
const phone = (answer: 'copied' | 'shown') => {
  const p = { held: 'theirs', copyText: async (t: string) => { p.held = t; return answer; } };
  NM.KokonadaClipboard = p;
  return p;
};

it.each(['copied', 'shown'] as const)('the text is on the clipboard, and the answer is the phone\'s: %s', async (answer) => {
  const p = phone(answer);
  expect(await Clipboard.copyText('פרטים · 1.0')).toBe(answer);
  expect(p.held).toBe('פרטים · 1.0');
});

it('no module, a refusal or an odd answer: nothing is said to be copied', async () => {
  expect(await Clipboard.copyText('x')).toBeNull();
  NM.KokonadaClipboard = { copyText: async () => { throw new Error('refused'); } };
  expect(await Clipboard.copyText('x')).toBeNull();
  NM.KokonadaClipboard = { copyText: async () => true };
  expect(await Clipboard.copyText('x')).toBeNull();
});

it('an empty text does not wipe what the person had there', async () => {
  const p = phone('copied');
  expect([await Clipboard.copyText(''), p.held]).toEqual([null, 'theirs']);
});
