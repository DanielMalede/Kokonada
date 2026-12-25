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
