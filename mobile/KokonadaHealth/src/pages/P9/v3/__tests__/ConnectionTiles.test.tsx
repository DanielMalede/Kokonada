// The tester's phone shows no placeholder. Spotify's rows hold Spotify's own icon: white by night, black by day, 24 (never
// under 21), half its size clear on every side, no edge and no fill. Health Connect has no official asset in the repo, so
// its tile holds a neutral line glyph, drawn as the strap's tile is. Neither has words; both are decoration, the row says
// what it is.
import React from 'react';
import { Text } from 'react-native';
import { flat, texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { accountMount, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { ConnectScreen } from '../../../P6/v3/ConnectScreen';
import { HealthConnectConnRow, SpotifyConnRow } from '../ConnectionRows';
import { MusicScreen } from '../MusicScreen';
import { VaultScreen } from '../VaultScreen';

const all = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');
const host = (root: Node, id: string) => all(root, id)[0];
const decorative = (n: Node) => {
  expect(n.props.importantForAccessibility).toBe('no-hide-descendants');
  expect(n.props.accessibilityElementsHidden).toBe(true);
};

const expectGlyphTile = (row: Node) => {
  const tile = host(row, 'tile');
  expect(tile.findAllByType(Text)).toHaveLength(0);
  expect(host(tile, 'hc-glyph')).toBeDefined();
  expect(flat(tile).borderStyle).toBe('solid');
  decorative(tile);
  expect(texts(row)).not.toMatch(/סמל|Logo/);
};

const expectIcon = (row: Node, theme: 'night' | 'day') => {
  const icon = host(row, 'spotify-icon');
  expect(flat(icon)).toMatchObject({ width: 24, height: 24 });
  expect((icon.props.source as { testUri: string }).testUri).toContain(`screen/Spotify_Primary_Logo_RGB_${theme === 'night' ? 'White' : 'Black'}.png`);
  const box = host(row, 'spotify-icon-tile');
  for (const k of ['borderWidth', 'borderColor', 'backgroundColor']) expect(flat(box)[k]).toBeUndefined();
  decorative(box);
  // Clear space of half the icon's size on every side: what the box holds around it, with the row's gap to the words on one side, the
  // row's own padding on the other, and over and under it.
  const above = (key: 'gap' | 'paddingVertical' | 'paddingHorizontal') => {
    let n: any = box.parent;
    while (n && flat(n)[key] === undefined) n = n.parent;
    return Number(flat(n)[key]);
  };
  const beside = (Number(flat(box).width) - 24) / 2;
  const HALF = 12;
  expect(beside + above('gap')).toBeGreaterThanOrEqual(HALF);
  expect(beside + above('paddingHorizontal')).toBeGreaterThanOrEqual(HALF);
  expect((Number(flat(box).height) - 24) / 2 + above('paddingVertical')).toBeGreaterThanOrEqual(HALF);
  expect(host(row, 'tile')).toBeUndefined();
  expect(texts(row)).toContain('Spotify');
  expect(texts(row)).not.toMatch(/סמל|Logo/);
};

describe.each([['he', 'night'], ['en', 'day']] as const)('the connection tiles, %s by %s', (lang, theme) => {
  const mounted = async (el: React.ReactElement, before?: (h: Awaited<ReturnType<typeof harness>>) => Promise<void>) => {
    const h = await harness();
    h.s().setLang(lang);
    await before?.(h);
    return h.mount(el, { theme });
  };

  it('Spotify in "אישי"', async () => {
    const r = await mounted(<SpotifyConnRow />);
    expectIcon(host(r.root, 'you-spotify-row'), theme);
  });

  it('Spotify on the music page', async () => {
    const r = await mounted(<MusicScreen />);
    expectIcon(host(r.root, 'music-spotify-row'), theme);
  });

  it('Spotify on the music page while a disconnect waits for the server', async () => {
    const r = await mounted(<MusicScreen />, async (h) => {
      h.device.online = false;
      h.srv.online = false;
      h.s().setOnline(false);
      await h.s().spotifyDisconnect();
    });
    expectIcon(host(r.root, 'music-spotify-row'), theme);
  });

  it('Spotify on the connect page', async () => {
    const r = await mounted(<ConnectScreen />);
    expectIcon(host(r.root, 'connect-row'), theme);
  });

  it('Health Connect in "אישי"', async () => {
    const r = await mounted(<HealthConnectConnRow />);
    expectGlyphTile(host(r.root, 'you-hc-row'));
  });

  it('Health Connect in the vault', async () => {
    const h = await accountMount();
    h.signIn({ id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null });
    h.s().setLang(lang);
    const r = await h.mount(<VaultScreen />);
    await flushAll();
    expectGlyphTile(r.root.findAll((n) => n.props.testID === 'vault-hc-row')[0]);
  });
});
