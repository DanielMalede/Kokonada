// The language of the page in the export is the store's own: the same choice and the same phone give the same answer.
import { accountHarness, FakeLocal } from '../../state/v3/__tests__/__fixtures__/accountHarness';
import { LANG_KEY } from '../../state/v3/appStore';
import { appLang } from '../appLang';

it.each(['he', 'en', 'sys', null])('chosen %s: as the store speaks, on every phone', async (choice) => {
  for (const system of ['', 'he_IL', 'iw_IL', 'he', 'en_US', 'fr-FR', 'hen']) {
    const local = new FakeLocal();
    if (choice) local.setItem(LANG_KEY, choice);
    const h = await accountHarness({ local, signedIn: true, systemLang: system });
    expect([system, appLang({ local, systemLang: () => system })]).toEqual([system, h.s().lang]);
    h.s().dispose();
  }
});

it('with nothing known it is Hebrew, as in the store', () => {
  expect(appLang({})).toBe('he');
});
