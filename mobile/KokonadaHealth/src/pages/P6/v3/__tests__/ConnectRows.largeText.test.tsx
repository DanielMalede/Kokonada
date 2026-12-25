// A row with a tile at large text (prototype :209 .fsL .row:has(.gtile), .fs2): from 130% the button goes under the words, as wide
// as the row and 48 high; at 200% the tile goes over them too (UI-871, MG-493). Real store over the stateful fakes.
import React from 'react';
import { accountMount, act } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { flat, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { PGProvider } from '../../../../design/pg/theme/PGProvider';
import { ConnectScreen } from '../ConnectScreen';

const hosts = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');
async function rows(lang: 'he' | 'en', fontScale: number) {
  const h = await accountMount();
  if (lang === 'en') await act(() => h.s().setLang('en'));
  const r = await h.mount(<PGProvider theme="night" direction={lang === 'he' ? 'rtl' : 'ltr'} fontScale={fontScale}><ConnectScreen /></PGProvider>);
  const all = hosts(r.root, 'connect-row');
  expect(all.length).toBeGreaterThanOrEqual(3);
  return {
    row: new Set(all.map((n) => flat(n).flexDirection)),
    align: new Set(all.map((n) => flat(n).alignItems)),
    head: new Set(hosts(r.root, 'connect-row.head').map((n) => flat(n).flexDirection)),
    end: new Set(hosts(r.root, 'connect-row.end').map((n) => flat(n).flexDirection)),
    solid: flat(hosts(r.root, 'connect-spotify.visual')[0]).minHeight,
  };
}

describe.each(['he', 'en'] as const)('the rows of "חיבורים", %s', (lang) => {
  it('at 129% the button is at the end of its row', async () => {
    expect(await rows(lang, 1.29)).toEqual({ row: new Set(['row']), align: new Set(['center']), head: new Set(['row']), end: new Set(['row']), solid: 40 });
  });
  it('at 130% it is under the words, as wide as the row, 48 high', async () => {
    expect(await rows(lang, 1.3)).toEqual({ row: new Set(['column']), align: new Set(['stretch']), head: new Set(['row']), end: new Set(['column']), solid: 48 });
  });
  it('at 200% the tile is over the words', async () => {
    expect((await rows(lang, 2)).head).toEqual(new Set(['column']));
  });
});
