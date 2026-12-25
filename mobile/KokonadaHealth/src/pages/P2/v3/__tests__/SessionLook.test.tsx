// UI-1002/1003 (LOOK-1 findings 5 and 8): the Spotify strip's action is 12 px, the first tone, 600 (:531); the plan pill names
// the direction after the minutes, in the first tone (:1259 PLANP).
import React from 'react';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PGText } from '../../../../design/pg/components/PGText';
import { SessionScreen } from '../SessionScreen';

async function board(device: Record<string, unknown>, dir: string) {
  const h = await harness();
  const r = await h.mount(<SessionScreen />);
  await act(() => h.store.setState((s: any) => ({
    device: { ...s.device, loaded: true, spotifyInstalled: true, ...device },
    nextPlan: { ...(s.nextPlan ?? {}), persistent: { ...(s.nextPlan?.persistent ?? {}), setLenMin: 40, dir } },
  }) as never));
  return { h, r };
}

describe('the board\'s look', () => {
  it('the strip\'s action: caption, tone 1, 600', async () => {
    const { r } = await board({ spotify: 'expired' }, 'auto');
    const btn = r.root.findAll((n: any) => n.props.testID === 'spotify-well-btn' && typeof n.props.onPress === 'function')[0];
    const label = btn.findAllByType(PGText)[0];
    expect(label.props).toMatchObject({ step: 'caption', tone: 1, weight: 600 });
  });
  it('the plan pill: "40 דק׳" then "· להישאר כאן"', async () => {
    const { r } = await board({ spotify: 'connected' }, 'stay');
    expect(texts(r.root)).toContain('40 דק׳ | · להישאר כאן');
  });
});
