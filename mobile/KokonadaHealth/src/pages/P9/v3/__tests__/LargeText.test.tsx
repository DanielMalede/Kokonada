// Tile rows at large text (prototype :209 `.fsL .row:has(.gtile)`, `.fs2`): from 130% the pill goes under the words, as wide as the row and 48 high;
// at 200% the tile goes over the words too (MG-493, UI-889). The rows of "חיבורים" on "אישי" are the real ones, over the stateful fakes.
import React from 'react';
import { StyleSheet } from 'react-native';
import { flat, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PGProvider } from '../../../../design/pg/theme/PGProvider';
import type { AccountSession } from '../../../../state/v3/accountPort';
import { YouScreen } from '../YouScreen';

const GOOGLE: AccountSession = { id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null };
const hosts = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');

async function rows(lang: 'he' | 'en', fontScale: number) {
  const h = await harness();
  // The harness phone has Spotify connected (the pill then reads 'disconnect', testID you-spotify-off); the connect pill is the not-connected one.
  h.device.sp.status = 'not_connected';
  if (lang === 'en') await h.s().setLang('en');
  await h.s().loadDevice();
  h.store.setState({ session: GOOGLE, screen: 'you' });
  const r = await h.mount(<PGProvider theme="night" direction={lang === 'he' ? 'rtl' : 'ltr'} fontScale={fontScale}><YouScreen /></PGProvider>);
  await flush();
  const row = hosts(r.root, 'you-spotify-row')[0];
  return {
    row: flat(row).flexDirection,
    align: flat(row).alignItems,
    head: flat(hosts(r.root, 'you-spotify-row.head')[0]).flexDirection,
    pill: flat(hosts(r.root, 'you-spotify.visual')[0]).minHeight,
  };
}

describe.each(['he', 'en'] as const)('a tile row of "אישי", %s', (lang) => {
  it('at 100% the pill is at the end of the row, 40 high', async () => {
    expect(await rows(lang, 1)).toEqual({ row: 'row', align: 'center', head: 'row', pill: 40 });
  });
  it('at 129% it is still at the end of the row', async () => {
    expect((await rows(lang, 1.29)).row).toBe('row');
  });
  it('at 130% the pill is under the words, as wide as the row, 48 high', async () => {
    expect(await rows(lang, 1.3)).toEqual({ row: 'column', align: 'stretch', head: 'row', pill: 48 });
  });
  it('at 200% the tile is over the words too', async () => {
    expect((await rows(lang, 2)).head).toBe('column');
  });
});

// RA-8: the account block is 58 high at least, which at large text its two lines outgrow, so the first heading followed them with only its
// own 6. From above 100% the list keeps its 20 of top room; at 100% it has none, and its scroll starts at 236 (pebbleTails.test.tsx).
describe('the room between the account block and the list', () => {
  async function listTop(fontScale: number) {
    const h = await harness();
    await h.s().loadDevice();
    h.store.setState({ session: GOOGLE, screen: 'you' });
    const r = await h.mount(<PGProvider theme="night" direction="rtl" fontScale={fontScale}><YouScreen /></PGProvider>);
    await flush();
    const list = r.root.findAll((n) => !!n.props.contentContainerStyle)[0];
    return (StyleSheet.flatten(list.props.contentContainerStyle) as { paddingTop?: number }).paddingTop ?? 0;
  }
  it('200%: at least 20 under the account lines', async () => { expect(await listTop(2)).toBeGreaterThanOrEqual(20); });
  it('just above 100% the lines can already outgrow the block: the room is there', async () => { expect(await listTop(1.15)).toBeGreaterThanOrEqual(20); });
  it('100%: none, so nothing moves', async () => { expect(await listTop(1)).toBe(0); });
});
