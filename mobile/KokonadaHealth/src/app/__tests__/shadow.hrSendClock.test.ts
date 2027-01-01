// MB-632 (RA-B8), MB-633 (RA-B9): the sender's clock. A phone clock set back stops nothing, a strap that beats a
// little faster than once a second loses no reading, and the relinked strap settles again and stays quiet in a pause.
import { createHrSend, HC_POLL_MS, type HcSample, type HrSend, type PlayingState } from '../hrSend';
import type { StrapSample } from '../../health/hrSampleTap';
import type { BiometricPushPayload } from '../../net/wire';

const BACK_MS = 20 * 60_000;

let open: HrSend | null = null;
afterEach(() => { open?.stop(); open = null; jest.useRealTimers(); });

function phone() {
  const p = { t: 10_000_000, state: 'playing' as PlayingState, armed: true, hc: null as HcSample | null, reads: 0 };
  let strap: (s: StrapSample) => void = () => undefined;
  let playing: () => void = () => undefined;
  const sent: BiometricPushPayload[] = [];
  const none = () => () => undefined;
  open = createHrSend({
    socket: { emit: (_e, x) => { sent.push(x); }, connected: () => true },
    armed: () => p.armed, subscribeArmed: none, account: () => true, readAllowed: () => true,
    playing: { current: () => p.state, subscribe: (cb) => { playing = cb; return () => undefined; } },
    strap: { subscribe: (cb) => { strap = cb; return () => undefined; } },
    latestHc: async () => { p.reads += 1; return p.hc; }, now: () => p.t,
  });
  return {
    p, sent,
    beat: (bpm: number, linkedAt = p.t) => strap({ bpm, at: p.t, linkedAt }),
    set: (s: PlayingState) => { p.state = s; playing(); },
    bpms: () => sent.map((x) => x.raw.bpm),
    settled: () => sent.map((x) => x.raw.settled),
  };
}

it('a phone clock set back does not stop the strap', () => {
  const c = phone();
  c.beat(70);
  c.p.t -= BACK_MS;
  c.beat(71);
  expect(c.bpms()).toEqual([70, 71]);
});

it('a clock set back after a pause does not stop the strap either', () => {
  const c = phone();
  c.set('paused');
  c.p.t += 30_000;
  c.set('playing');
  c.p.t -= BACK_MS;
  c.beat(72);
  c.p.t += 1_000;
  c.beat(73);
  expect(c.bpms()).toEqual([72, 73]);
});

it('a clock set back does not stop the Health Connect read, nor its next record', async () => {
  jest.useFakeTimers();
  const c = phone();
  c.p.hc = { bpm: 64, at: c.p.t - 1_000 };
  await jest.advanceTimersByTimeAsync(HC_POLL_MS);
  c.p.t += 60_000;
  c.beat(70);
  c.p.t -= BACK_MS;
  c.p.hc = { bpm: 66, at: c.p.t - 1_000 };
  await jest.advanceTimersByTimeAsync(HC_POLL_MS);
  expect(c.bpms()).toEqual([64, 70, 66]);
});

it('beats that come 980 and 1020 ms apart are all sent', () => {
  const c = phone();
  for (let i = 0; i < 40; i++) { c.beat(70 + i); c.p.t += i % 2 ? 1_020 : 980; }
  expect(c.sent).toHaveLength(40);
});

it('a relinked strap settles again: not in its first minute, then yes', () => {
  const c = phone();
  let link = c.p.t;
  const beats = (n: number) => { for (let i = 0; i < n; i++) { c.beat(70, link); c.p.t += 1_000; } };
  beats(62);
  expect(c.settled()[61]).toBe(true);
  c.p.t += 20_000;
  link = c.p.t;
  beats(62);
  const after = c.settled().slice(62);
  expect([after[0], after[59], after[61]]).toEqual([false, false, true]);
});

it('a strap that comes back while the set is paused, or after the consent went, sends nothing', () => {
  const c = phone();
  c.set('paused');
  c.p.t += 20_000;
  c.beat(80);
  c.set('playing');
  c.p.armed = false;
  c.p.t += 1_000;
  c.beat(81);
  expect(c.sent).toEqual([]);
});
