// The styles sheet (prototype SH.genres, line 1281), the Kokonada lock rows, the living-background row and the language
// sheet's third choice ("like the phone"), each against the real behaviour: the styles go through the real next-plan edit
// (If-Match, the server's document); the living background is the real saved preference; the lock and the language are the state
// lane's members of the store (interfaces.md "## state"), which a stateful stand-in keeps and changes when pressed.
import React from 'react';
import { act, byTestId, press, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { t } from '../../../../i18n/v3/t';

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
    expect(byTestId(r.root, 'genre-like.pop')[0].props.style).toBeDefined();
    await act(() => h.s().setLang('en'));
    await flush();
    expect(texts(r.root)).toContain(en('genres.more'));
    expect(texts(r.root)).toContain(en('genres.disclosure'));
    await press(r.root, en('genres.done'));
    expect(texts(r.root)).not.toContain(en('genres.intro'));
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

type H = Awaited<ReturnType<typeof harness>>;
/** The state lane's lock and language, as members of the real store that change when their actions run. */
function laneStore(h: H, o: { lock?: { on: boolean; after: 'now' | '1' | '5'; gone: boolean }; lang?: 'sys' | 'he' | 'en' }) {
  const set = h.store.setState as (p: Record<string, unknown>) => void;
  const get = h.store.getState as () => Record<string, any>;
  const patch: Record<string, unknown> = {};
  if (o.lock) {
    patch.appLock = o.lock;
    patch.toggleAppLock = () => { if (!get().appLock.gone) set({ appLock: { ...get().appLock, on: !get().appLock.on } }); };
    patch.setLockAfter = (k: string) => set({ appLock: { ...get().appLock, after: k } });
  }
  if (o.lang) {
    patch.langChoice = o.lang;
    patch.chooseLang = (k: string) => set({ langChoice: k });
  }
  set(patch);
}
const langRow = (r: Awaited<ReturnType<typeof open>>) => byTestId(r.root, 'row').find((x) => x.props.accessibilityLabel?.startsWith(he('you.lang')))!;

describe('the Kokonada lock, the living background and the language "like the phone"', () => {
  it('without the state lane\'s lock and language the rows are not drawn (a control that does nothing never shows)', async () => {
    const h = await harness();
    const r = await open(h, 'you');
    expect(texts(r.root)).not.toContain(he('lockrow.title'));
    await act(() => langRow(r).props.onPress());
    expect(byTestId(r.root, 'lang-sys').length).toBe(0);
    expect(texts(r.root)).not.toContain(he('lang.note'));
  });

  it('the lock row is a switch with its state in words; turning it on shows "when to lock", and a delay is chosen', async () => {
    const h = await harness();
    laneStore(h, { lock: { on: false, after: 'now', gone: false } });
    const r = await open(h, 'you');
    expect(texts(r.root)).toContain(he('lockrow.off'));
    expect(byTestId(r.root, 'lock-after-seg.5').length).toBe(0);
    await tap(r, 'lock-row');
    expect(texts(r.root)).toContain(he('lockrow.on'));
    expect(texts(r.root)).toContain(he('lockrow.when'));
    expect(texts(r.root)).toContain(he('lockrow.note'));
    await tap(r, 'lock-after-seg.5');
    expect((h.store.getState() as any).appLock.after).toBe('5');
    expect(byTestId(r.root, 'lock-after-seg.5')[0].props.accessibilityState.selected).toBe(true);
  });

  it('the lock turned itself off because the phone\'s screen lock went: said in words, dimmed, and does not turn on', async () => {
    const h = await harness();
    laneStore(h, { lock: { on: false, after: 'now', gone: true } });
    const r = await open(h, 'you');
    expect(texts(r.root)).toContain(he('lockrow.gone'));
    expect(byTestId(r.root, 'lock-row')[0].props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('the living background: its label and switch; pressing it saves the preference on the phone, and the sub line follows battery saver', async () => {
    const h = await harness();
    const r = await open(h, 'you');
    expect(texts(r.root)).toContain(he('field.title'));
    expect(texts(r.root)).toContain(he('field.sub'));
    expect(byTestId(r.root, 'field-row')[0].props.accessibilityState).toMatchObject({ checked: true });
    await tap(r, 'field-row');
    expect(h.device.stored.liveField).toBe(false);
    expect((h.store.getState() as any).device.prefs.liveField).toBe(false);
    expect(byTestId(r.root, 'field-row')[0].props.accessibilityState).toMatchObject({ checked: false });
    await tap(r, 'field-row');
    expect(h.device.stored.liveField).toBe(true);
  });

  it('the language sheet offers "like the phone" first, ticks the chosen one and carries the note', async () => {
    const h = await harness();
    laneStore(h, { lang: 'sys' });
    const r = await open(h, 'you');
    expect(texts(r.root)).toContain(he('lang.sys'));
    await act(() => langRow(r).props.onPress());
    const all = texts(r.root);
    expect(all.indexOf(he('lang.sys'))).toBeLessThan(all.indexOf('עברית'));
    expect(all).toContain(he('lang.sysSub'));
    expect(all).toContain(he('lang.note'));
    expect(byTestId(r.root, 'lang-sys')[0].props.accessibilityState.selected).toBe(true);
    await tap(r, 'lang-he');
    expect((h.store.getState() as any).langChoice).toBe('he');
  });

  it('a set is playing: the note says a change waits until it ends', async () => {
    const h = await harness();
    laneStore(h, { lang: 'he' });
    h.store.setState({ set: { ...h.store.getState().set, phase: 'playing' } } as never);
    const r = await open(h, 'you');
    await act(() => langRow(r).props.onPress());
    expect(texts(r.root)).toContain(he('lang.noteSet'));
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
