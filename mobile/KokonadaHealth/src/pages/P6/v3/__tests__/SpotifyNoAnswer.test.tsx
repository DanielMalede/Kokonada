// UI-1151 row 6, prototype L654 and L769: the wait for Spotify says "no answer within 30 seconds" after 30 seconds in the foreground, with
// "try again" and the way out. The seconds the person spends in Spotify do not count, and an answer that comes later is still taken.
import React from 'react';
import { AppState } from 'react-native';
import { act, press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { t } from '../../../../i18n/v3/t';

const he = (k: Parameters<typeof t>[0]) => t(k, 'he');

async function waiting() {
  const h = await harness();
  h.device.sp.status = 'not_connected';
  h.device.holdSpotify = true;
  h.s().go('connect');
  const r = await h.mount(<PebbleRoot />);
  await flush();
  const handlers: Array<(s: string) => void> = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: (s: string) => void) => { handlers.push(cb); return { remove: jest.fn() }; }) as never);
  jest.useFakeTimers();
  await act(() => byTestId(r.root, 'connect-spotify')[0].props.onPress());
  await press(r.root, he('spotify.go'));
  const tell = async (state: string) => { await act(async () => { handlers.slice().forEach((cb) => cb(state)); }); };
  const pass = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
  return { h, r, tell, pass };
}

afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

describe('the Spotify wait after 30 seconds in the foreground', () => {
  it('waits, then says no answer came, with "try again" and "בלי מוזיקה"; the phone still listens', async () => {
    const { h, r, pass } = await waiting();
    expect(texts(r.root)).toContain(he('spotify.waiting'));
    await pass(29_000);
    expect(texts(r.root)).toContain(he('spotify.waiting'));
    expect(texts(r.root)).not.toContain(he('spotify.noAnswer'));
    await pass(2_000);
    expect(texts(r.root)).toContain(he('spotify.noAnswer'));
    expect(texts(r.root)).toContain(he('common.tryAgain'));
    expect(texts(r.root)).toContain(he('spotify.noMusic'));
    expect(texts(r.root)).not.toContain(he('spotify.waiting'));
    expect(h.s().device.spotifyFlow).toBe('waiting'); // the store still waits: nothing was cancelled
    expect(h.device.spCancelled).toBe(0);
  });

  it('an answer that comes after the 30 seconds is still taken: the sheet closes and Spotify is connected', async () => {
    const { h, r, pass } = await waiting();
    await pass(31_000);
    expect(texts(r.root)).toContain(he('spotify.noAnswer'));
    await act(async () => { h.device.answerSpotify('connected'); });
    expect(h.s().sheet).toBeNull();
    expect(h.s().device.spotify).toBe('connected');
  });

  it('"בלי מוזיקה" after that stops the wait: a late answer changes nothing on the phone (MB-852)', async () => {
    const { h, r, pass } = await waiting();
    await pass(31_000);
    await press(r.root, he('spotify.noMusic'));
    expect(h.device.spCancelled).toBe(1);
    await act(async () => { h.device.answerSpotify('connected'); });
    expect([h.s().sheet, h.s().device.spotify, h.s().device.spotifyFlow]).toEqual([null, 'not_connected', 'idle']);
  });

  it('the seconds away in Spotify do not count', async () => {
    const { r, tell, pass } = await waiting();
    await pass(20_000);
    await tell('background');
    await pass(120_000);
    expect(texts(r.root)).toContain(he('spotify.waiting'));
    await tell('active');
    await pass(9_000);
    expect(texts(r.root)).toContain(he('spotify.waiting'));
    await pass(2_000);
    expect(texts(r.root)).toContain(he('spotify.noAnswer'));
  });

  it('"try again" starts one clean wait, and it says no answer again after another 30 seconds', async () => {
    const { h, r, pass } = await waiting();
    await pass(31_000);
    await press(r.root, he('common.tryAgain'));
    expect(texts(r.root)).toContain(he('spotify.waiting'));
    expect(h.device.spConnects).toBe(2);
    await pass(29_000);
    expect(texts(r.root)).toContain(he('spotify.waiting'));
    await pass(2_000);
    expect(texts(r.root)).toContain(he('spotify.noAnswer'));
  });
});
