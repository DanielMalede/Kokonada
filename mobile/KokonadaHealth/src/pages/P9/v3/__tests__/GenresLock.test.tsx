// The styles sheet (prototype SH.genres, line 1281), the Kokonada lock rows, the living-background row and the language
// sheet's third choice ("like the phone"), each against the real behaviour: the styles go through the real next-plan edit
// (If-Match, the server's document); the living background is the real saved preference; the lock and the language are the state
// store's own members (appLock, langChoice), pressed through the real phone-lock fake of the account harness.
import React from 'react';
import { StyleSheet } from 'react-native';
import { rgbaString } from '../../../../design/pg/color/colour';
import { PEBBLE } from '../../../../design/pg/tokens/pebble.generated';
import { act, byTestId, flat, press, pressables, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { accountMount, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { FakeLocal } from '../../../../state/v3/__tests__/__fixtures__/accountHarness';
import { FakeDevice } from '../../../../state/v3/__tests__/__fixtures__/fakeDevice';
import { YouScreen } from '../YouScreen';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { t } from '../../../../i18n/v3/t';


// The ink effect is a fake that did not compile, as in the jest environment (no GPU): the root draws its still field, and the living-background
// row says this phone cannot run it. (The compiled case is pinned in YouScreen.test.)
const mockEffect = jest.fn();
jest.mock('../../../../design/pg/ink/inkEffect', () => ({ ...jest.requireActual('../../../../design/pg/ink/inkEffect'), inkEffect: () => mockEffect() }));
beforeEach(() => mockEffect.mockReturnValue({ status: 'fallback', reason: 'the ink shader did not compile' }));

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);
const en = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'en', v);

async function open(h: Awaited<ReturnType<typeof harness>>, screen: 'music' | 'you') {
  h.s().go(screen);
  const r = await h.mount(<PebbleRoot />);
  await flush();
  return r;
}
const tap = async (r: Awaited<ReturnType<typeof open>>, id: string) => { await act(() => byTestId(r.root, id)[0].props.onPress()); await flush(); };


describe('the styles sheet', () => {
  it('the music row says what is chosen, and opens the sheet with its text in the prototype order', async () => {
    const h = await harness();
    const r = await open(h, 'music');
    expect(texts(r.root)).toContain(he('music.styles'));
    expect(texts(r.root)).toContain(he('music.stylesAll'));
    await tap(r, 'music-styles');
    const all = texts(r.root);
    const at = [he('genres.title'), he('genres.intro'), he('genres.more'), he('genres.no'), he('genres.disclosure'), he('genres.done')].map((x) => all.indexOf(x));
    expect(at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1]))).toBe(true);
    expect(byTestId(r.root, 'genre-like.rock').length).toBe(1);
    expect(byTestId(r.root, 'genre-no.world').length).toBe(1);
  });

  it('a chosen style takes its fill as a layer of its own, which fades (prototype .chip background-color .2s)', async () => {
    const h = await harness();
    const r = await open(h, 'music');
    await tap(r, 'music-styles');
    const fill = () => r.root.findAll((n) => n.props.testID === 'genre-like.rock.fill' && typeof n.type === 'string')[0];
    expect(fill()).toBeDefined();
    await tap(r, 'genre-like.rock');
    expect(StyleSheet.flatten(fill().props.style).backgroundColor).toBe(rgbaString(PEBBLE.themes.night.selected.chipFill));
  });

  it('"more of this" writes the next plan; "not these" takes the style out of the other list; the row names both', async () => {
    const h = await harness();
    const r = await open(h, 'music');
    await tap(r, 'music-styles');
    await tap(r, 'genre-like.rock');
    expect(h.srv.nextPlan.persistent.styles).toEqual(['rock']);
    expect(byTestId(r.root, 'genre-like.rock')[0].props.accessibilityState).toEqual({ checked: true, disabled: false });
    // A style marked "more" is unavailable under "not these" until it is taken off.
    await tap(r, 'genre-no.rock');
    expect(h.srv.nextPlan.persistent.excludeStyles).toEqual([]);
    await tap(r, 'genre-no.metal');
    expect(h.srv.nextPlan.persistent.excludeStyles).toEqual(['metal']);
    await tap(r, 'music-styles');
    expect(byTestId(r.root, 'genre-no.metal')[0].props.accessibilityState.checked).toBe(true);
    expect(texts(r.root)).toContain(`${he('style.rock')} · ${he('music.stylesNo', { n: he('style.metal') })}`);
  });

  it('three chosen: the rest wait and the sheet says so; taking one off frees them', async () => {
    const h = await harness();
    const r = await open(h, 'music');
    await tap(r, 'music-styles');
    for (const k of ['pop', 'rock', 'indie']) await tap(r, `genre-like.${k}`);
    expect(texts(r.root)).toContain(he('genres.full'));
    await tap(r, 'genre-like.jazz');
    expect(h.srv.nextPlan.persistent.styles).toEqual(['pop', 'rock', 'indie']);
    expect(byTestId(r.root, 'genre-like.jazz')[0].props.accessibilityState.disabled).toBe(true);
    await tap(r, 'genre-like.rock');
    expect(byTestId(r.root, 'genre-like.jazz')[0].props.accessibilityState.disabled).toBe(false);
  });

  it('every chip is a 48dp press, in both languages, and the same sheet reads in English', async () => {
    const h = await harness();
    const r = await open(h, 'music');
    await tap(r, 'music-styles');
    const allChips48 = () => {
      const chips = pressables(r.root).filter((n) => /^genre-(like|no)\./.test(String(n.props.testID)));
      expect(chips).toHaveLength(30); // both lists, every style
      for (const c of chips) {
        const id = c.props.testID;
        expect([id, Number(flat(c).minHeight) >= 48, Number(flat(c).minWidth) >= 48]).toEqual([id, true, true]);
        // and the chip that is drawn is 48 high too (.chip), not a small shape in a large press
        const shape = c.findAll((n) => typeof n.type === 'string' && StyleSheet.flatten(n.props.style)?.paddingHorizontal !== undefined)[0];
        expect([id, StyleSheet.flatten(shape.props.style).minHeight]).toEqual([id, 48]);
      }
    };
    allChips48();
    await act(() => h.s().setLang('en'));
    await flush();
    allChips48();
    expect(texts(r.root)).toContain(en('genres.more'));
    expect(texts(r.root)).toContain(en('genres.disclosure'));
    await press(r.root, en('genres.done'));
    // The sheet itself is gone; the picture of it that falls (LayerExitHost) may still hold its words for a moment.
    expect([h.s().sheet, r.root.findAll((n) => n.props.testID === 'genres-sheet').length]).toEqual([null, 0]);
  });

  it('offline: the chips are unavailable and nothing is written', async () => {
    const h = await harness();
    const r = await open(h, 'music');
    await tap(r, 'music-styles');
    await act(() => h.s().setOnline(false));
    await tap(r, 'genre-like.pop');
    expect(h.srv.nextPlan.persistent.styles).toEqual([]);
  });
});

const langRow = (r: Awaited<ReturnType<typeof open>>) => byTestId(r.root, 'row').find((x) => x.props.accessibilityLabel?.startsWith(he('you.lang')))!;

/** "אישי" over the account harness (the phone's own lock, the app lock and the sheets of the account), as the root draws it. */
async function openAccount(opts: { gone?: boolean } = {}) {
  const local = new FakeLocal();
  const h = await accountMount({ local, signedIn: true, device: new FakeDevice() });
  h.lock.can = 'ok';
  if (opts.gone) h.store.setState({ appLock: { on: false, after: 'now', gone: true } });
  h.s().go('you');
  const r = await h.mount(<YouScreen />);
  await flushAll();
  return { h, r };
}
const press$ = async (r: { root: any }, id: string) => { await act(() => byTestId(r.root, id)[0].props.onPress()); await flushAll(); };

describe('the Kokonada lock, the living background and the language "like the phone"', () => {
  it('the lock row is a switch with its state in words; turning it on shows "when to lock", and a delay is chosen', async () => {
    const { h, r } = await openAccount();
    expect(texts(r.root)).toContain(he('lockrow.off'));
    expect(byTestId(r.root, 'lock-after-seg.5').length).toBe(0);
    await press$(r, 'lock-row');
    expect(h.s().appLock.on).toBe(true);
    expect(texts(r.root)).toContain(he('lockrow.on'));
    expect(texts(r.root)).toContain(he('lockrow.when'));
    expect(texts(r.root)).toContain(he('lockrow.note'));
    await press$(r, 'lock-after-seg.5');
    expect(h.s().appLock.after).toBe('5');
    expect(byTestId(r.root, 'lock-after-seg.5')[0].props.accessibilityState.selected).toBe(true);
  });

  it('the lock turned itself off because the phone\'s screen lock went: said in words, its switch dimmed, and does not turn on', async () => {
    const { h, r } = await openAccount({ gone: true });
    expect(texts(r.root)).toContain(he('lockrow.gone'));
    // Only the switch dims (prototype L1023): the row is not disabled, its words are whole, and a press answers (LookFixes.test, LOOK-3 34).
    expect(byTestId(r.root, 'lock-row')[0].props.accessibilityState).toMatchObject({ checked: false });
    expect(r.root.findAll((n) => n.props.testID === 'lock-row.dim' && typeof n.type === 'string')).toHaveLength(1);
    expect(h.s().appLock.on).toBe(false);
  });

  it('the living background: its label and switch; pressing it saves the preference on the phone, and the sub line says when this phone cannot run it', async () => {
    const h = await harness();
    const r = await open(h, 'you');
    expect(texts(r.root)).toContain(he('field.title'));
    expect(texts(r.root)).toContain(he('field.fail'));
    expect(byTestId(r.root, 'field-row')[0].props.accessibilityState).toMatchObject({ checked: true });
    await tap(r, 'field-row');
    expect(h.device.stored.liveField).toBe(false);
    expect((h.store.getState() as any).device.prefs.liveField).toBe(false);
    expect(byTestId(r.root, 'field-row')[0].props.accessibilityState).toMatchObject({ checked: false });
    await tap(r, 'field-row');
    expect(h.device.stored.liveField).toBe(true);
  });

  it('the language sheet offers "like the phone" first, ticks the chosen one, carries the note, and a choice applies and closes it', async () => {
    const h = await harness();
    const r = await open(h, 'you');
    expect(texts(r.root)).toContain(he('lang.sys'));
    await act(() => langRow(r).props.onPress());
    const all = texts(r.root);
    expect(all.indexOf(he('lang.sys'))).toBeLessThan(all.indexOf('עברית'));
    expect(all).toContain(he('lang.sysSub'));
    expect(all).toContain(he('lang.note'));
    expect(byTestId(r.root, 'lang-sys')[0].props.accessibilityState.selected).toBe(true);
    await tap(r, 'lang-en');
    expect(h.s().langChoice).toBe('en');
    expect(h.s().lang).toBe('en');
    expect(byTestId(r.root, 'lang-sheet').length).toBe(0);
  });

  it('a set is playing: the note says a change waits until it ends, and the store says so in a toast and keeps the language', async () => {
    const h = await harness();
    await h.toPlaying();
    const r = await open(h, 'you');
    await act(() => langRow(r).props.onPress());
    expect(texts(r.root)).toContain(he('lang.noteSet'));
    await tap(r, 'lang-en');
    expect(h.s().langChoice).toBe('sys');
    expect(h.s().toast?.key).toBe('lang.afterSet');
  });
});

describe('the closing rows of the music settings', () => {
  it('the data note closes the page, and the battery row shows only while offers with the screen off are on, and opens the phone\'s settings', async () => {
    const { Linking } = require('react-native');
    const open$ = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    const h = await harness();
    const r = await open(h, 'music');
    expect(texts(r.root)).toContain(he('music.dataNote'));
    expect(byTestId(r.root, 'music-battery').length).toBe(0);
    // offers with the screen off are on (turned on through its own explanatory sheet elsewhere)
    await act(() => h.store.setState({ device: { ...h.store.getState().device, prefs: { ...h.store.getState().device.prefs, bgOffers: true } } } as never));
    await flush();
    expect(byTestId(r.root, 'music-battery').length).toBe(1);
    expect(texts(r.root)).toContain(he('music.batterySub'));
    await tap(r, 'music-battery');
    expect(open$).toHaveBeenCalledTimes(1);
    open$.mockRestore();
  });
});
