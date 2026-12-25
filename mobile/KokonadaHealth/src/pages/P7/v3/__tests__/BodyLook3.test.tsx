// LOOK-3 on the body page (prototype V.body, L550-L554, L700, L799): the number takes the pebble's ink, the head and the pebble stay fixed
// while the block under them scrolls, the refresh answer is a toast (the failure a line under the title), and the number is not read again
// while the app is away.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { act, press, texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { t } from '../../../../i18n/v3/t';
import { INK, WHITE } from '../../../../design/pg/components/paint';
import { appActivity } from '../../../../design/pg/ink/useAppActive';
import { fontStyleFor } from '../../../../design/pg/type/typeScale';
import { BODY_RISE } from '../metrics';
import { pebbleNumberInk } from '../BodyScreen';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);
const iso = (msAgo: number) => new Date(Date.now() - msAgo).toISOString();
const byId = (root: Node, id: string) => root.findAll((n) => n.props.testID === id);
const host = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');

async function open(h: Awaited<ReturnType<typeof harness>>) {
  h.s().go('body');
  const r = await h.mount(<PebbleRoot />);
  await flush();
  return r;
}

const LIGHT = { p: '#FFFFFF', s: '#FFFFFF', a: '#FFFFFF' };
const DEEP = { p: '#101030', s: '#181840', a: '#202050' };

describe('body: the number on the pebble takes the pebble\'s ink (L552, L700)', () => {
  it('by day on a light coloured pebble the number is the dark ink with no shadow', () => {
    expect(pebbleNumberInk(LIGHT, 'day', 1)).toEqual({ color: INK, shadow: false });
  });

  it('on a deep coloured pebble it is white with the shadow, by day and by night', () => {
    expect(pebbleNumberInk(DEEP, 'night', 1)).toEqual({ color: WHITE, shadow: true });
  });

  it('on the clear pebble (no colour yet) it takes the screen\'s own text colour: none given, and none of the pebble\'s shadow', () => {
    expect(pebbleNumberInk(LIGHT, 'day', 0.2)).toEqual({ color: undefined, shadow: false });
    expect(pebbleNumberInk(DEEP, 'night', 0.2)).toEqual({ color: undefined, shadow: false });
  });
});

describe('body: the head and the pebble stay fixed, the rest scrolls (L550-L554)', () => {
  it('the title, the status, the number and its caption are outside the scroll; the tiles are inside it', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'active', estimate: true, source: 'ble_strap', sampleAt: iso(10_000) }, restingHr: { bpm: 58, source: 'health_connect', at: iso(3_600_000) } };
    h.store.setState({ liveHr: { bpm: 72, at: Date.now() - 2_000 } });
    const r = await open(h);
    const scroll = byId(r.root, 'body-scroll')[0];
    expect(scroll).toBeTruthy();
    for (const id of ['body-title-row', 'body-status', 'pebble-bpm', 'pebble-caption']) {
      expect(byId(r.root, id).length).toBeGreaterThan(0);
      expect(byId(scroll, id)).toHaveLength(0);
    }
    expect(byId(scroll, 'tile-sources').length).toBeGreaterThan(0);
    expect(byId(scroll, 'tile-resting').length).toBeGreaterThan(0);
  });

  it('the title row stands at y 46: the head rises 12 over the frame\'s 58 (finding 33)', async () => {
    const h = await harness({ granted: true });
    const r = await open(h);
    const head = host(r.root, 'body-head')[0];
    expect(StyleSheet.flatten(head.props.style)).toMatchObject({ marginTop: -BODY_RISE });
    expect(byId(head, 'body-title-row').length).toBeGreaterThan(0);
  });

  it('without consent the title stands at the same place and the explanation is what scrolls', async () => {
    const h = await harness();
    const r = await open(h);
    expect(StyleSheet.flatten(host(r.root, 'body-head')[0].props.style)).toMatchObject({ marginTop: -BODY_RISE });
    expect(texts(byId(r.root, 'body-scroll')[0])).toContain(he('bodyScr.emptyTitle'));
  });
});

describe('body: the refresh answer (L799)', () => {
  it('a refresh that works says "updated" in a toast, not in a line under the tiles', async () => {
    const h = await harness({ granted: true });
    const r = await open(h);
    await press(r.root, he('bodyScr.refresh'));
    await flush();
    expect(h.s().toast?.key).toBe('bodyScr.updatedDone');
    expect(texts(byId(r.root, 'body-scroll')[0])).not.toContain(he('bodyScr.updatedDone'));
  });

  it('a refresh that fails says so in the status line under the title, and keeps what was shown', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'steady', estimate: true, source: 'ble_strap', sampleAt: iso(10_000) }, restingHr: null };
    const r = await open(h);
    h.srv.failPulse = true;
    await press(r.root, he('bodyScr.refresh'));
    await flush();
    expect(texts(host(r.root, 'body-status')[0])).toContain(he('bodyScr.error'));
    expect(texts(byId(r.root, 'body-scroll')[0])).not.toContain(he('bodyScr.error'));
    expect(texts(r.root)).toContain(he('body.steady'));
    expect(h.s().toast?.key).not.toBe('bodyScr.updatedDone');
  });
});

describe('body: the number is not read while the app is away', () => {
  const bpmOf = (r: { root: Node }) => host(r.root, 'pebble-bpm').map((n) => ([] as unknown[]).concat(n.props.children).join('')).join('');

  it('the 5 second timer stops in the background and the number is read once when the app comes back', async () => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick', 'queueMicrotask'] });
    const listeners = new Set<(active: boolean) => void>();
    const away = jest.spyOn(appActivity, 'isActive').mockReturnValue(true);
    const sub = jest.spyOn(appActivity, 'subscribe').mockImplementation((l) => { listeners.add(l); return () => { listeners.delete(l); }; });
    try {
      const h = await harness({ granted: true });
      h.store.setState({ liveHr: { bpm: 72, at: Date.now() } });
      const r = await open(h);
      expect(bpmOf(r)).toBe('72');
      await act(async () => { listeners.forEach((l) => l(false)); });
      h.store.setState({ liveHr: { bpm: 80, at: Date.now() } });
      await act(async () => { jest.advanceTimersByTime(20_000); });
      expect(bpmOf(r)).toBe('72');
      await act(async () => { listeners.forEach((l) => l(true)); });
      expect(bpmOf(r)).toBe('80');
    } finally {
      away.mockRestore();
      sub.mockRestore();
      jest.useRealTimers();
    }
  });
});

describe('body: the confidence word', () => {
  it('is drawn on the 500 face, not the 600 face with a weight put over it (finding 25)', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'active', estimate: true, source: 'ble_strap', sampleAt: iso(10_000) }, restingHr: null };
    const r = await open(h);
    const word = r.root.findAllByType(Text).find((n) => ([] as unknown[]).concat(n.props.children).join('') === he('bodyScr.conf.mid'));
    expect(word).toBeTruthy();
    expect(StyleSheet.flatten(word!.props.style)).toMatchObject(fontStyleFor('label', 500).style);
  });
});
