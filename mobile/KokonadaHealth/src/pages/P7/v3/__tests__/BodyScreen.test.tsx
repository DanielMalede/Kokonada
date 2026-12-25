// P7 "גוף" (V.body): the body-state word as an estimate with its source (DEC-207), the resting heart rate (Garmin
// Connect for display only, DEC-211), data age, refresh, and the states without a grant. No HRV and no sleep
// (DEC-212). The word is never an emotion word, and the estimate notice (DEC-216) sits with it.
import React from 'react';
import { act, press, texts, byTestId, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { t } from '../../../../i18n/v3/t';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);
const iso = (msAgo: number) => new Date(Date.now() - msAgo).toISOString();

async function open(h: Awaited<ReturnType<typeof harness>>) {
  h.s().go('body');
  const r = await h.mount(<PebbleRoot />);
  await flush();
  return r;
}

describe('body — states without a grant', () => {
  it('no consent: "כאן יופיע הגוף שלך", and one primary that goes to the consent and back', async () => {
    const h = await harness();
    const r = await open(h);
    expect(texts(r.root)).toContain(he('bodyScr.emptyTitle'));
    expect(texts(r.root)).toContain(he('bodyScr.empty'));
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
    await press(r.root, he('bodyScr.connect'));
    expect(h.s().screen).toBe('consent');
    await act(() => h.s().back());
    expect(h.s().screen).toBe('body');
  });

  it('the empty text names no HRV and no sleep (DEC-212)', async () => {
    const h = await harness();
    const r = await open(h);
    expect(texts(r.root)).not.toMatch(/HRV|תנודתיות|שינה/);
  });

  it('a withdrawal waiting for the connection: the note, and no way to connect', async () => {
    const h = await harness({ granted: true });
    h.srv.online = false;
    await act(() => h.s().setOnline(false));
    await act(() => h.s().withdrawConsent());
    const r = await open(h);
    expect(texts(r.root)).toContain(he('bodyScr.wdPending'));
    expect(byTestId(r.root, 'primary')).toHaveLength(0);
  });
});

describe('body — with a grant', () => {
  it('shows the word as an estimate with its source, no emotion word, the AI notice and the not-a-medical-device line', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: iso(30_000) }, restingHr: null };
    const r = await open(h);
    const all = texts(r.root);
    expect(all).toContain(he('body.quiet'));
    expect(all).toContain(he('bodyScr.estimate'));
    expect(all).toContain(he('bodyScr.source.ble_strap'));
    expect(all).toContain(he('ai.bodyNotice'));
    expect(all).toContain(he('bodyScr.notMedical'));
    expect(all).not.toContain(he('mood.calm'));
  });

  it('data age: live from the strap, hours ago, and older than a day', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'active', estimate: true, source: 'ble_strap', sampleAt: iso(20_000) }, restingHr: null };
    const r = await open(h);
    expect(texts(r.root)).toContain(he('bodyScr.live'));
    h.srv.pulse = { body: { bodyState: 'active', estimate: true, source: 'health_connect', sampleAt: iso(3 * 3_600_000) }, restingHr: null };
    await act(() => h.s().refreshPulse());
    expect(texts(r.root)).toContain(he('bodyScr.updated', { when: he('bodyScr.age.hours', { n: 3 }) }));
    h.srv.pulse = { body: { bodyState: 'active', estimate: true, source: 'health_connect', sampleAt: iso(30 * 3_600_000) }, restingHr: null };
    await act(() => h.s().refreshPulse());
    expect(texts(r.root)).toContain(he('bodyScr.old'));
  });

  it('no reading at all says so, and shows no word', async () => {
    const h = await harness({ granted: true });
    const r = await open(h);
    expect(texts(r.root)).toContain(he('bodyScr.noReading'));
    for (const w of ['quiet', 'active', 'slowed', 'brisk', 'steady'] as const) expect(texts(r.root)).not.toContain(he(`body.${w}`));
  });

  it('resting heart rate with its number, its unit and its source', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: null, estimate: true, source: null, sampleAt: null }, restingHr: { bpm: 58, source: 'health_connect', at: iso(3_600_000) } };
    const r = await open(h);
    expect(texts(r.root)).toContain(he('bodyScr.restHr'));
    expect(texts(r.root)).toContain('58');
    expect(texts(r.root)).toContain(he('bodyScr.bpm'));
    expect(texts(r.root)).toContain(he('bodyScr.source.health_connect'));
    // The sample's age, from the day it was taken; never called an average.
    expect(texts(r.root)).toContain(he('bodyScr.age.hours', { n: 1 }));
    expect(texts(r.root)).not.toContain('ממוצע');
  });

  it('Garmin Connect gives resting heart rate for display only: its source and the line that it sets no body state', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: null, estimate: true, source: null, sampleAt: null }, restingHr: { bpm: 61, source: 'garmin_connect', at: iso(3_600_000) } };
    const r = await open(h);
    expect(texts(r.root)).toContain(he('bodyScr.source.garmin_connect'));
    expect(texts(r.root)).toContain(he('bodyScr.garmin'));
  });

  it('"רענון" asks the server again, shows it is syncing, and says the data was updated', async () => {
    const h = await harness({ granted: true });
    const r = await open(h);
    const before = h.srv.log.filter((l) => l.event === 'GET /api/pulse/state').length;
    await press(r.root, he('bodyScr.refresh'));
    await flush();
    expect(h.srv.log.filter((l) => l.event === 'GET /api/pulse/state').length).toBe(before + 1);
    expect(texts(r.root)).toContain(he('bodyScr.updatedDone'));
  });

  it('a failed read keeps what was shown and says it failed; "רענון" tries again', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'steady', estimate: true, source: 'ble_strap', sampleAt: iso(10_000) }, restingHr: null };
    const r = await open(h);
    h.srv.failPulse = true;
    await press(r.root, he('bodyScr.refresh'));
    await flush();
    expect(texts(r.root)).toContain(he('bodyScr.error'));
    expect(texts(r.root)).toContain(he('body.steady'));
  });

  it('access removed in the phone settings: the line and "לאשר שוב"', async () => {
    const h = await harness({ granted: true });
    h.device.hc.granted = 'all';
    const r = await open(h);
    h.device.hc.granted = 'none';
    await act(() => h.s().loadDevice());
    expect(texts(r.root)).toContain(he('bodyScr.hcGone'));
    await press(r.root, he('bodyScr.allowAgain'));
    expect(h.s().sheet).toEqual({ kind: 'os' });
  });

  it('the Body tab is in the tab bar and leads here from the board', async () => {
    const h = await harness({ granted: true });
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await press(r.root, he('tab.body'));
    await flush();
    expect(h.s().screen).toBe('body');
    await press(r.root, he('session.tab'));
    expect(h.s().screen).toBe('session');
  });

  it('withdrawing the consent clears the screen to its empty state', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: iso(10_000) }, restingHr: null };
    const r = await open(h);
    expect(texts(r.root)).toContain(he('body.quiet'));
    await act(() => h.s().withdrawConsent());
    await flush();
    expect(texts(r.root)).not.toContain(he('body.quiet'));
    expect(texts(r.root)).toContain(he('bodyScr.emptyTitle'));
  });
});

describe('body — the live reading in the pebble (L550-L556)', () => {
  const bpmOf = (r: { root: Node }) => r.root.findAll((n) => n.props.testID === 'pebble-bpm' && typeof n.type === 'string').map((n) => ([] as unknown[]).concat(n.props.children).join('')).join('');

  it('a fresh strap number is drawn big in the pebble, with "per minute · live" and the confidence, and nothing but display', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'active', estimate: true, source: 'ble_strap', sampleAt: iso(10_000) }, restingHr: null };
    h.store.setState({ liveHr: { bpm: 72, at: Date.now() - 2_000 } });
    const r = await open(h);
    expect(bpmOf(r)).toBe('72');
    expect(texts(r.root)).toContain(`${he('bodyScr.bpm')} · ${he('bodyScr.liveWord')}`);
    expect(texts(r.root)).toContain(he('bodyScr.conf.mid'));
  });

  it('without a fresh number the pebble shows the word and no number', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'health_connect', sampleAt: iso(10_000) }, restingHr: null };
    const r = await open(h);
    expect(bpmOf(r)).toBe('');
    expect(texts(r.root)).toContain(he('body.quiet'));
  });

  it('an old reading draws a dash and "no recent reading", never a number', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'active', estimate: true, source: 'health_connect', sampleAt: iso(30 * 3_600_000) }, restingHr: null };
    const r = await open(h);
    expect(texts(r.root)).toContain('—');
    expect(texts(r.root)).toContain(he('bodyScr.noReading'));
    expect(texts(r.root)).toContain(he('bodyScr.conf.low'));
  });

  // UI-1155 (prototype L883): a live number turns every 1.6 s, not every 5; the 5 s timer stays for a reading that is not live (BodyLook3). It is still not read on every sample.
  it('the live number is read again on a timer, not on every sample', async () => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick', 'queueMicrotask'] });
    try {
      const h = await harness({ granted: true });
      h.store.setState({ liveHr: { bpm: 72, at: Date.now() } });
      const r = await open(h);
      expect(bpmOf(r)).toBe('72');
      h.store.setState({ liveHr: { bpm: 80, at: Date.now() } });
      await flush();
      expect(bpmOf(r)).toBe('72');
      await act(async () => { jest.advanceTimersByTime(5_000); });
      expect(bpmOf(r)).toBe('80');
    } finally {
      jest.useRealTimers();
    }
  });

  it('with no consent there is no number', async () => {
    const h = await harness();
    h.store.setState({ liveHr: { bpm: 72, at: Date.now() } });
    const r = await open(h);
    expect(bpmOf(r)).toBe('');
  });
});

describe('body — the sentence and the line under it (L715-L716)', () => {
  it('the sentence names the state, and with no personal baseline yet the line says so, then the confidence', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'health_connect', sampleAt: iso(2 * 60_000) }, restingHr: null };
    const r = await open(h);
    const all = texts(r.root);
    expect(all).toContain(he('bodyScr.head.quiet'));
    expect(all).toContain(he('bodyScr.base.none'));
    expect(all).toContain(he('bodyScr.confidence'));
    // The baseline is null today, so no sentence that compares to one is drawn.
    expect(all).not.toContain('קרוב לבסיס שלך');
  });

  it('with a baseline the line says how the heart rate stands against it, in the prototype words (L715)', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'health_connect', sampleAt: iso(2 * 60_000) }, restingHr: null, baseline: { bpm: 58, days: 9, compare: 'slightly_above' } };
    const r = await open(h);
    expect(texts(r.root)).toContain(he('bodyScr.base.slightlyAbove'));
    expect(texts(r.root)).not.toContain(he('bodyScr.base.none'));
  });

  it('with a baseline but no fresh sample the line says nothing of the kind, and not that there is no baseline', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'health_connect', sampleAt: iso(2 * 60_000) }, restingHr: null, baseline: { bpm: 58, days: 9, compare: null } };
    const r = await open(h);
    expect(texts(r.root)).not.toContain(he('bodyScr.base.none'));
    expect(texts(r.root)).toContain(he('bodyScr.confidence'));
  });

  it('each state has its own sentence, and none of them names HRV', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'slowed', estimate: true, source: 'health_connect', sampleAt: iso(2 * 60_000) }, restingHr: null };
    const r = await open(h);
    expect(texts(r.root)).toContain(he('bodyScr.head.slowed'));
    expect(texts(r.root)).not.toMatch(/HRV|תנודתיות/);
  });

  it('an old reading: "not enough recent data", and the pebble stays neutral until the next reading', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'health_connect', sampleAt: iso(30 * 3_600_000) }, restingHr: null };
    const r = await open(h);
    expect(texts(r.root)).toContain(he('bodyScr.head.old'));
    expect(texts(r.root)).toContain(he('bodyScr.base.old'));
  });

  it('Health Connect lost with a reading of hours ago: the data is from before, and Health Connect does not update', async () => {
    const h = await harness({ granted: true });
    h.device.hc.granted = 'all';
    h.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'health_connect', sampleAt: iso(3 * 3_600_000) }, restingHr: null };
    const r = await open(h);
    h.device.hc.granted = 'none';
    await act(() => h.s().loadDevice());
    expect(texts(r.root)).toContain(he('bodyScr.base.hcStale', { n: 3 }));
  });
});
