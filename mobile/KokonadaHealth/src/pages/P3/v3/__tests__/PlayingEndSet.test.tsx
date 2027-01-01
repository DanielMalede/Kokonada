// RA-3: a quiet "לסיים את הסט" on the playing screen ends the set as user_stopped (a deviation from the prototype,
// which has no stop control; reported to the owner). Without it nothing a person can press frees the next set.
import React from 'react';
import { press, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PlayingScreen } from '../PlayingScreen';
import { GenesisScreen } from '../../../P2/v3/GenesisScreen';

describe('P3 playing — end the set (RA-3)', () => {
  it('"לסיים את הסט" sends set_end user_stopped, stops the music and shows the end of the set', async () => {
    const h = await harness();
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await press(r.root, 'לסיים את הסט');
    await flush();
    expect(h.srv.log.filter((l) => l.event === 'set_end').map((l) => (l.payload as { reason: string }).reason)).toEqual(['user_stopped']);
    expect(h.s().set.phase).toBe('ended');
    expect(h.player.playing).toBe(false);
    expect(texts(r.root)).not.toContain('לסיים את הסט');
  });

  it('a set left playing: the busy failure offers to end it', async () => {
    const h = await harness();
    h.store.setState({ orphanSet: 'set-left' });
    h.srv.opts.failBuild = null;
    h.store.setState({ set: { ...h.s().set, phase: 'failed', failure: 'already_playing' } });
    const r = await h.mount(<GenesisScreen />);
    expect(texts(r.root)).toContain('לסיים את הסט הקודם');
  });
});
