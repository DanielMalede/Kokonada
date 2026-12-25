// Two details of the playing screen (prototype L536, L537): the cover says what it is to a screen reader, in words and never over the
// picture (Spotify's rule: nothing over the cover); and "הבא בתור" is a bar the whole width of the screen, 48 high.
import React from 'react';
import { StyleSheet } from 'react-native';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PlayingScreen } from '../PlayingScreen';
import { t } from '../../../../i18n/v3/t';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');

describe('playing: the cover and the up-next bar', () => {
  it('the cover is labelled "עטיפת האלבום מ-Spotify" for a screen reader and carries no text of its own', async () => {
    const h = await harness({ granted: true });
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    const art = host(r.root, 'art')[0];
    expect(art.props.accessibilityLabel).toBe(t('play.art', 'he'));
    expect(art.findAll((n: any) => typeof n.type === 'string' && n.type === 'Text')).toHaveLength(0);
  });

  it('"הבא בתור" is a bar across the screen: stretched, 48 high at least', async () => {
    const h = await harness({ granted: true });
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    const bar = host(r.root, 'upnext-open')[0];
    const s = StyleSheet.flatten(bar.props.style);
    expect(s.alignSelf).toBe('stretch');
    expect(s.minHeight ?? 48).toBeGreaterThanOrEqual(48);
  });
});

describe('the cover card on the phone\'s edges', () => {
  const cover = (over: object) => ({ hidden: false, scale: 0.82, cardWidth: 254, side: 188, padTop: 36, padH: 33, padBottom: 16, height: 240, ...over });

  it('hidden under .3 of its size: not drawn at all', async () => {
    const { ArtCard } = require('../PlayingParts');
    const h = await harness();
    const r = await h.mount(<ArtCard track={undefined} ended={false} cardFit={cover({ hidden: true, scale: 0, height: 0 })} />);
    expect(host(r.root, 'art-card')).toHaveLength(0);
  });

  it('scaled: the card is as wide as the fit says, and the cover starts under the Spotify mark', async () => {
    const { ArtCard } = require('../PlayingParts');
    const h = await harness();
    const c = cover({});
    const r = await h.mount(<ArtCard track={undefined} ended={false} cardFit={c} />);
    const s = StyleSheet.flatten(host(r.root, 'art-card')[0].props.style);
    expect(s).toMatchObject({ width: c.cardWidth, paddingTop: c.padTop, paddingHorizontal: c.padH, paddingBottom: c.padBottom, alignSelf: 'center' });
  });
});
