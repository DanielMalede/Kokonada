// The notes the playing screen shows when the music is not simply playing (prototype V.playing, L538): playback stopped on the
// phone, Spotify not answering, an outside pause, a long pause that ended the set, the song loading. The state lane derives
// `playIssue` and `extKind` (state/v3/playNote.ts); here they are set on the real store the way it sets them.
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
    for (const k of ['play.fail', 'play.source', 'play.ext.out', 'play.ext.long'] as const) expect(all).not.toContain(he(k));
  });

  it.each([
    ['fail', 'play.fail', 'play.fail.go'],
    ['source', 'play.source', 'play.source.go'],
    ['device', 'play.device', 'play.device.go'],
    ['spclosed', 'play.spclosed', 'play.spclosed.go'],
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

  it('an outside pause says that the set is held and that no heart rate is kept during the pause, with its one button', async () => {
    const { r } = await playing({ playIssue: 'ext', extKind: 'out' });
    expect(texts(r.root)).toContain(he('play.ext.out'));
    expect(texts(r.root)).toContain(he('play.ext.go'));
    expect(byTestId(r.root, 'play-note-go')).toHaveLength(1);
  });

  it.each(['call', 'ear', 'app'] as const)('an outside pause whose cause the phone told: %s', async (kind) => {
    const { r } = await playing({ playIssue: 'ext', extKind: kind });
    expect(texts(r.root)).toContain(he(`play.ext.${kind}`));
    expect(texts(r.root)).not.toContain(he('play.ext.out'));
    expect(byTestId(r.root, 'play-note-go')).toHaveLength(1);
  });

  it('while the strap settles the "why" row says so (L1243); what the person just asked for comes first', async () => {
    const { h, r } = await playing({ bleWarm: true });
    expect(texts(r.root)).toContain(he('row.bleWarm'));
    await act(async () => { h.store.setState((s) => ({ set: { ...s.set, steer: { ...s.set.steer, now: -1 } } })); });
    expect(texts(r.root)).not.toContain(he('row.bleWarm'));
    expect(texts(r.root)).toContain(he('steer.now.softer'));
  });

  it('a press that lands after the next song says so under its half, and "from the next track" once that song plays', async () => {
    const { h, r } = await playing();
    const at = (steerAt: number, trackIndex: number) => act(async () => { h.store.setState((s) => ({ set: { ...s.set, steer: { waiting: -1, now: 0 }, steerAt, trackIndex } })); });
    await at(2, 0);
    expect(texts(r.root)).toContain(he('steer.fromLater'));
    expect(texts(r.root)).not.toContain(he('steer.fromNext'));
    await at(2, 1);
    expect(texts(r.root)).toContain(he('steer.fromNext'));
    expect(texts(r.root)).not.toContain(he('steer.fromLater'));
  });

  it('after a long pause the set is over: the note is drawn in the ended state, in words only, above the end card', async () => {
    const { h, r } = await playing();
    await act(() => h.s().endSet('user_stopped'));
    await act(async () => { h.store.setState({ playIssue: 'ext', extKind: 'long' } as never); });
    expect(texts(r.root)).toContain(he('play.ext.long'));
    expect(texts(r.root)).not.toContain(he('play.ext.go'));
    expect(byTestId(r.root, 'play-note-go')).toHaveLength(0);
  });

  it('while the song loads the artist line says so and the bar is half faded', async () => {
    const { r } = await playing({ playIssue: 'buffer' });
    expect(texts(r.root)).toContain(he('play.buffer'));
    const bar = r.root.findAll((n: any) => n.props.testID === 'progress-wrap' && typeof n.type === 'string')[0];
    expect(bar).toBeTruthy();
    const flat = JSON.stringify(bar.props.style);
    expect(flat).toContain('"opacity":0.5');
  });
});
