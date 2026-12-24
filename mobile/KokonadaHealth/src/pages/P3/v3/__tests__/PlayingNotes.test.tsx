// The notes the playing screen shows when the music is not simply playing (prototype V.playing, L538): playback stopped on the
// phone, playing on another device, Spotify closed, another account, the strap gone, an outside pause, the song loading; and the
// two lines about the strap settling and Android stopping the app in the background. The view reads four fields of the state
// (`playIssue`, `extKind`, `bleWarm`, `bgKilled`) that the state lane adds; here they are set on the real store.
import React from 'react';
import { act, press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PlayingScreen } from '../PlayingScreen';
import { t } from '../../../../i18n/v3/t';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);

async function playing(fields: Record<string, unknown> = {}) {
  const h = await harness({ granted: true });
  await h.toPlaying();
  const r = await h.mount(<PlayingScreen />);
  if (Object.keys(fields).length) await act(async () => { h.store.setState(fields as never); });
  return { h, r };
}

describe('playing: the notes (L538)', () => {
  it('nothing of them while the music plays', async () => {
    const { r } = await playing();
    const all = texts(r.root);
    for (const k of ['play.fail', 'play.device', 'play.spclosed', 'play.acct', 'play.source', 'play.bgKilled'] as const) expect(all).not.toContain(he(k));
  });

  it.each([
    ['fail', 'play.fail', 'play.fail.go'],
    ['device', 'play.device', 'play.device.go'],
    ['spclosed', 'play.spclosed', 'play.spclosed.go'],
    ['acct', 'play.acct', 'play.acct.go'],
    ['source', 'play.source', 'play.source.go'],
  ] as const)('%s: its words and its one button', async (issue, line, go) => {
    const { r } = await playing({ playIssue: issue });
    expect(texts(r.root)).toContain(he(line));
    expect(texts(r.root)).toContain(he(go));
    expect(byTestId(r.root, 'play-note-go')).toHaveLength(1);
  });

  it('"להמשיך כאן" starts the music again on this phone', async () => {
    const { h, r } = await playing();
    await act(() => h.s().pause());
    expect(h.player.playing).toBe(false);
    await act(async () => { h.store.setState({ playIssue: 'fail' } as never); });
    await press(r.root, he('play.fail.go'));
    expect(h.player.playing).toBe(true);
  });

  it('an outside pause says what stopped it, that steering waits and that no heart rate is kept during the pause', async () => {
    const { r } = await playing({ playIssue: 'ext', extKind: 'call' });
    expect(texts(r.root)).toContain(he('play.ext.call'));
    expect(texts(r.root)).toContain(he('play.ext.go'));
  });

  it('after a long pause the set is over and the points are kept', async () => {
    const { r } = await playing({ playIssue: 'ext', extKind: 'long' });
    expect(texts(r.root)).toContain(he('play.ext.long'));
  });

  it('while the song loads the artist line says so and the bar is half faded', async () => {
    const { r } = await playing({ playIssue: 'buffer' });
    expect(texts(r.root)).toContain(he('play.buffer'));
    const bar = r.root.findAll((n: any) => n.props.testID === 'progress-wrap' && typeof n.type === 'string')[0];
    expect(bar).toBeTruthy();
    const flat = JSON.stringify(bar.props.style);
    expect(flat).toContain('"opacity":0.5');
  });

  it('the strap settling: the why row says there are no offers yet', async () => {
    const { r } = await playing({ bleWarm: true });
    expect(texts(r.root)).toContain(he('play.bleWarmRow'));
  });

  it('Android stopped the app in the background: the line and "לסוללה"', async () => {
    const { r } = await playing({ bgKilled: true });
    expect(texts(r.root)).toContain(he('play.bgKilled'));
    expect(texts(r.root)).toContain(he('play.bgKilled.go'));
  });
});
