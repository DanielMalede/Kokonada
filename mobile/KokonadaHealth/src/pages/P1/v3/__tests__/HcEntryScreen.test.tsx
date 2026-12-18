// V.hcentry: the screen the app opens on when it is entered from Health Connect (its privacy-rationale intent).
// It explains what would be read (heart rate and resting heart rate, DEC-212), that nothing is read before an
// account, an explicit consent and Health Connect's own permission, and routes to the consent.
import React from 'react';
import { press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { t } from '../../../../i18n/v3/t';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);

describe('Health Connect entry', () => {
  it('says where you came from, what is read, and that nothing is read before consent', async () => {
    const h = await harness();
    h.s().go('hcentry');
    const r = await h.mount(<PebbleRoot />);
    const all = texts(r.root);
    expect(all).toContain(he('hcentry.title'));
    expect(all).toContain(he('hcentry.body'));
    expect(all).toContain(he('hcentry.nothing'));
    expect(all).not.toMatch(/HRV|תנודתיות|שינה/);
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
  });

  it('"להתחיל" leads to the consent screen; "חזרה" from it returns here', async () => {
    const h = await harness();
    h.s().go('hcentry');
    const r = await h.mount(<PebbleRoot />);
    await press(r.root, he('hcentry.start'));
    expect(h.s().screen).toBe('consent');
    h.s().back();
    expect(h.s().screen).toBe('hcentry');
  });

  it('with a consent already given "להתחיל" opens the consent screen to manage it', async () => {
    const h = await harness({ granted: true });
    h.s().go('hcentry');
    const r = await h.mount(<PebbleRoot />);
    await press(r.root, he('hcentry.start'));
    expect(h.s().screen).toBe('consent');
  });

  it('"לא עכשיו" goes to the board', async () => {
    const h = await harness();
    h.s().go('hcentry');
    const r = await h.mount(<PebbleRoot />);
    await press(r.root, he('hcentry.notNow'));
    await flush();
    expect(h.s().screen).toBe('session');
  });

  it('English reads in English', async () => {
    const h = await harness();
    h.s().setLang('en');
    h.s().go('hcentry');
    const r = await h.mount(<PebbleRoot />);
    expect(texts(r.root)).toContain('Kokonada and Health Connect');
  });
});
