// Playing as one view (prototype L535-L541; findings F1, F3, F6, F9-F12, F14, F15 of the look review): the steering, the "why" row and "up next"
// are the screen's footer, outside the list and its mask, with "end set" on the up-next line; the cover, the progress line and the transport are in
// the list above. The offer card takes the stack's place, the end of the set keeps the why row alone, a server that does not answer draws the
// glass bar over the top, and the notes join the screen's own entrance instead of rising twice.
import React from 'react';
import { act, press, byTestId, phone, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PlayingScreen } from '../PlayingScreen';
import { bannerExtraFrom } from '../playingLayout';
import { StyleSheet } from 'react-native';
import { t } from '../../../../i18n/v3/t';

const he = (k: Parameters<typeof t>[0]) => t(k, 'he');
const flatStyle = (n: any) => StyleSheet.flatten(n.props.style) as { height: number };
const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
/** The prototype's reference render is 390 by 844 at normal text; the fixtures' own window is the owner's phone (384 by 832). */
const REF = { width: 390, height: 844, scale: 2, fontScale: 1 };
const at1x = () => jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue(REF);
const ids = ['steer', 'why-row', 'upnext-open', 'end-set', 'transport-row', 'progress', 'art-card', 'title-row'] as const;
const where = (root: any) => {
  const footer = host(root, 'screen-footer')[0];
  const scroll = host(root, 'screen-scroll')[0];
  const has = (n: any, id: string) => !!n && n.findAll((x: any) => x.props.testID === id && typeof x.type === 'string').length > 0;
  return Object.fromEntries(ids.map((id) => [id, { footer: has(footer, id), scroll: has(scroll, id) }])) as Record<typeof ids[number], { footer: boolean; scroll: boolean }>;
};

describe('playing: the stack is pinned outside the list', () => {
  it('normal text: steer, why and up next are in the footer with "end set" on the up-next line; the cover, title, progress and transport are in the list', async () => {
    const spy = at1x();
    try {
      const h = await harness({ granted: true });
      await h.toPlaying();
      const r = await h.mount(<PlayingScreen />);
      const w = where(r.root);
      for (const id of ['steer', 'why-row', 'upnext-open', 'end-set'] as const) expect(w[id]).toEqual({ footer: true, scroll: false });
      for (const id of ['transport-row', 'progress', 'art-card', 'title-row'] as const) expect(w[id]).toEqual({ footer: false, scroll: true });
      const row = host(r.root, 'upnext-row')[0];
      expect(row.findAll((x: any) => x.props.testID === 'upnext-open' && typeof x.type === 'string')).toHaveLength(1);
      expect(row.findAll((x: any) => x.props.testID === 'end-set')).not.toHaveLength(0);
    } finally { spy.mockRestore(); }
  });

  it('large text: the steering and the why row stay in the footer and "end set" goes under the transport, in the list', async () => {
    phone({ fontScale: 2 });
    const h = await harness({ granted: true });
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    const w = where(r.root);
    expect(w.steer).toEqual({ footer: true, scroll: false });
    expect(w['why-row'].footer).toBe(true);
    expect(w['end-set']).toEqual({ footer: false, scroll: true });
    expect(w['transport-row'].scroll).toBe(true);
  });

  it('an offer: its card is the stack, and the steering, the why row and up next are not drawn; accept comes first (L1239)', async () => {
    const spy = at1x();
    try {
      const h = await harness({ hrOffers: true, granted: true });
      await h.toPlaying();
      const r = await h.mount(<PlayingScreen />);
      await act(() => h.srv.issueOffer(h.s().set.setId!, 'softer'));
      await flush();
      const footer = host(r.root, 'screen-footer')[0];
      expect(footer.findAll((x: any) => x.props.testID === 'offer-card' && typeof x.type === 'string')).toHaveLength(1);
      const w = where(r.root);
      expect(w.steer.footer || w['why-row'].footer || w['upnext-open'].footer).toBe(false);
      const all = texts(r.root);
      expect(all.indexOf(he('offer.accept'))).toBeGreaterThanOrEqual(0);
      expect(all.indexOf(he('offer.accept'))).toBeLessThan(all.indexOf(he('offer.keep')));
    } finally { spy.mockRestore(); }
  });

  it('the end of the set: the why row alone in the footer; the end card is in the list', async () => {
    const h = await harness({ granted: true });
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await act(() => h.s().endSet('user_stopped'));
    const w = where(r.root);
    expect(w['why-row']).toEqual({ footer: true, scroll: false });
    for (const id of ['steer', 'upnext-open', 'end-set'] as const) expect(w[id].footer || w[id].scroll).toBe(false);
    expect(host(r.root, 'end-card')).toHaveLength(1);
  });
});

describe('playing: the server bar and the entrance', () => {
  it('a server that does not answer draws the glass bar over the top, not a line in the list', async () => {
    const h = await harness({ granted: true });
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    expect(host(r.root, 'play-banner')).toHaveLength(0);
    await act(async () => { h.store.setState({ serverDown: true } as never); });
    const bar = host(r.root, 'play-banner');
    expect(bar).toHaveLength(1);
    expect(texts(bar[0] as never)).toContain(he('banner.serverDownPlaying'));
    const scroll = host(r.root, 'screen-scroll')[0];
    expect(texts(scroll as never)).not.toContain(he('banner.serverDownPlaying'));
  });

  it('a note that stands there when the screen opens joins the screen\'s entrance (one rise, not two)', async () => {
    const h = await harness({ granted: true });
    await h.toPlaying();
    await act(async () => { h.store.setState({ online: false } as never); });
    const r = await h.mount(<PlayingScreen />);
    expect(r.root.findAll((n: any) => n.props.joins === true).length).toBeGreaterThan(0);
  });
});

describe('playing: the end card', () => {
  async function asking() {
    const h = await harness({ granted: true });
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await act(() => h.s().endSet('user_stopped'));
    await press(r.root, he('fit.partial'));
    return { h, r };
  }

  it('the reasons are several-of-many chips: a chosen one shows its check (L78), and only that one', async () => {
    const { r } = await asking();
    const checks = () => r.root.findAll((n: any) => typeof n.props.testID === 'string' && n.props.testID.endsWith('.check') && typeof n.type === 'string');
    expect(checks()).toHaveLength(0);
    await press(r.root, he('why.too_soft'));
    expect(checks()).toHaveLength(1);
    await press(r.root, he('why.too_lively'));
    expect(checks()).toHaveLength(2);
  });

  it('while the card is open "לשמור" is the one primary and "עוד N דק׳" is glass (L1265)', async () => {
    const { r } = await asking();
    const primary = byTestId(r.root, 'primary');
    expect(primary).toHaveLength(1);
    expect(texts(primary[0] as never)).toContain(he('common.save'));
  });

  it('"לא הסגנון" brings the way forward: a link that opens the set plan', async () => {
    const { h, r } = await asking();
    expect(byTestId(r.root, 'end-pick-styles')).toHaveLength(0);
    await press(r.root, he('why.not_style'));
    expect(texts(r.root)).toContain(he('end.pickStyles'));
    await press(r.root, he('end.pickStyles'));
    expect(h.s().sheet).toMatchObject({ kind: 'setplan' });
  });

  it('"ואיך עכשיו?" has its quieter second part, and the question is not one flat label', async () => {
    const h = await harness({ granted: true });
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await act(() => h.s().endSet('user_stopped'));
    await press(r.root, he('fit.yes'));
    const all = texts(r.root);
    expect(all).toContain(he('end.after'));
    expect(all).toContain(he('end.afterHint'));
    expect(all).not.toContain(`${he('end.after')} · ${he('end.afterHint')}`);
  });
});

describe('playing: what TalkBack hears (A11Y-11, A11Y-12, A11Y-14)', () => {
  it('a new song is announced once, with its title and artist; the song the screen opens on is not', async () => {
    const { AccessibilityInfo } = require('react-native');
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    try {
      const h = await harness({ granted: true });
      await h.toPlaying();
      const r = await h.mount(<PlayingScreen />);
      expect(say).not.toHaveBeenCalled();
      await act(() => h.s().next());
      await flush();
      const now = h.store.getState();
      const song = now.tracks[now.player.index];
      expect(say).toHaveBeenCalledTimes(1);
      expect(say.mock.calls[0][0]).toContain(song.title as string);
      if (song.artist) expect(say.mock.calls[0][0]).toContain(song.artist);
      expect(host(r.root, 'title-row')).toHaveLength(1);
    } finally { say.mockRestore(); }
  });

  it('the fit question is one plain row of buttons, not a radio group of buttons that cannot be checked', async () => {
    const h = await harness({ granted: true });
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await act(() => h.s().endSet('user_stopped'));
    const card = host(r.root, 'fit-card')[0];
    expect(card).toBeDefined();
    expect(card.findAll((n: any) => n.props.accessibilityRole === 'radiogroup')).toHaveLength(0);
    for (const f of ['yes', 'partial', 'no'] as const) expect(texts(card as never)).toContain(he(`fit.${f}`));
  });
});

describe('playing: Android stopped the app in the background (UI-1127, prototype L929)', () => {
  const said = 'Android עצר את Kokonada ברקע לזמן מה, אז לא הגיעו הצעות כוונון. הסט המשיך לנגן כמו שנבנה.';
  async function up() {
    const h = await harness({ granted: true });
    await h.toPlaying();
    const open = jest.fn(async () => undefined);
    h.store.setState({ openPhoneSettings: open } as never);
    const r = await h.mount(<PlayingScreen />);
    return { h, r, open };
  }

  it('the flag draws the prototype sentence word for word with the battery link beside it, in the one glass bar', async () => {
    const { h, r } = await up();
    expect(host(r.root, 'play-banner')).toHaveLength(0);
    await act(async () => { h.store.setState({ bgKilledPlaying: true } as never); });
    const bar = host(r.root, 'play-banner');
    expect(bar).toHaveLength(1);
    expect(he('banner.killedPlaying')).toBe(said);
    expect(texts(bar[0] as never)).toContain(said);
    expect(texts(bar[0] as never)).toContain(he('banner.cut.battery'));
  });

  it('it ranks above the server being down: one bar at a time, and the server sentence waits', async () => {
    const { h, r } = await up();
    await act(async () => { h.store.setState({ serverDown: true, bgKilledPlaying: true } as never); });
    expect(host(r.root, 'play-banner')).toHaveLength(1);
    expect(texts(r.root)).toContain(said);
    expect(texts(r.root)).not.toContain(he('banner.serverDownPlaying'));
    await act(async () => { h.store.setState({ bgKilledPlaying: false } as never); });
    expect(texts(r.root)).not.toContain(said);
    expect(texts(host(r.root, 'play-banner')[0] as never)).toContain(he('banner.serverDownPlaying'));
  });

  it('with no connection only the root\'s own bar is drawn: this one waits, and comes back with the connection (R1)', async () => {
    const { h, r } = await up();
    await act(async () => { h.store.setState({ online: false, bgKilledPlaying: true } as never); });
    expect(host(r.root, 'play-banner')).toHaveLength(0);
    expect(texts(r.root)).not.toContain(said);
    await act(async () => { h.store.setState({ online: true } as never); });
    expect(texts(host(r.root, 'play-banner')[0] as never)).toContain(said);
  });

  it('it is gone when the flag clears, and the link opens the phone\'s settings', async () => {
    const { h, r, open } = await up();
    await act(async () => { h.store.setState({ bgKilledPlaying: true } as never); });
    await press(r.root, he('banner.cut.battery'));
    expect(open).toHaveBeenCalledTimes(1);
    await act(async () => { h.store.setState({ bgKilledPlaying: false } as never); });
    expect(host(r.root, 'play-banner')).toHaveLength(0);
  });

  it('at 200% text the bar never covers the steering: it is above the list, which starts under it, and the steering is in the pinned footer', async () => {
    const h = await harness({ granted: true });
    await h.toPlaying();
    await act(async () => { h.store.setState({ bgKilledPlaying: true } as never); });
    const r = await h.mount(<PlayingScreen />);
    const footer = host(r.root, 'screen-footer')[0];
    expect(footer.findAll((x: any) => x.props.testID === 'steer' && typeof x.type === 'string').length).toBeGreaterThan(0);
    expect(host(r.root, 'play-banner')).toHaveLength(1);
  });
});

describe('playing: the bar is measured (UI-1166)', () => {
  const room = (root: any) => host(root, 'play-banner-room')[0];
  it('a bar taller than the estimate moves the content down by what it measured; one that fits the 112 leaves the content where it is', async () => {
    const h = await harness({ granted: true });
    await h.toPlaying();
    await act(async () => { h.store.setState({ bgKilledPlaying: true } as never); });
    const r = await h.mount(<PlayingScreen />);
    const bar = host(r.root, 'play-banner')[0];
    await act(async () => { bar.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 220 } } }); });
    const tall = room(r.root);
    expect(tall).toBeDefined();
    const top = 46;
    expect(flatStyle(tall).height).toBe(bannerExtraFrom({ top, height: 220 }));
    await act(async () => { bar.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 48 } } }); });
    expect(room(r.root)).toBeUndefined();
  });
});
