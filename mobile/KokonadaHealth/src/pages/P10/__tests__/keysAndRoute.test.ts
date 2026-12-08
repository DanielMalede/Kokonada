jest.mock('@shopify/react-native-skia', () => require('../../../design/lab/__tests__/__fixtures__/skiaHeadless').skiaHeadless());

import { CATALOG_EN, HELD_EN } from '../../../i18n/catalog.en';
import { CATALOG_HE, HELD_HE } from '../../../i18n/catalog.he';
import { P10_COPY_SPEC, P10_REGULATED_KEYS, P10_VOICE_KEYS, voiceGuard } from '../copy/keys';
import { ROUTES } from '../route';

const GERSHAYIM = '\u05F4';

describe('P10 copy keys (charter §6) and route (C0 contract)', () => {
  it('every N key is in both catalogs, every R key is held in both (no R text in this tree)', () => {
    for (const [key, spec] of Object.entries(P10_COPY_SPEC)) {
      if (spec.class === 'N') {
        expect({ key, en: key in CATALOG_EN, he: key in CATALOG_HE }).toEqual({ key, en: true, he: true });
      } else {
        expect({ key, en: key in HELD_EN, he: key in HELD_HE }).toEqual({ key, en: true, he: true });
      }
    }
  });

  it('the R keys are derived from the spec, never hand-listed, and are exactly the charter §6 set', () => {
    expect([...P10_REGULATED_KEYS].sort()).toEqual(
      ['legal.aiDisclosure.short', 'onboarding.step.1.line', 'onboarding.step.2.line', 'onboarding.step.3.line', 'plate.a11y.hint', 'plate.a11y.label'].sort(),
    );
    expect(Object.keys(P10_COPY_SPEC)).not.toContain('onboarding.age.title');
  });

  it('declares P10.onboarding in the boot group, drawing a field, with the derived regulated keys', () => {
    expect(ROUTES).toHaveLength(1);
    const [route] = ROUTES;
    expect({ name: route.name, group: route.group, boot: route.boot, field: route.field }).toEqual({ name: 'P10.onboarding', group: 'boot', boot: 'onboarding', field: true });
    expect(route.regulatedKeys).toBe(P10_REGULATED_KEYS);
    expect(typeof route.component).toBe('function');
  });

  it('the voice guard (P10-C3, CMP-122): no U+05F4 in a voice key, EN and HE; a planted one fails', () => {
    const text = (catalog: Readonly<Record<string, string>>, key: string) => catalog[key] ?? null;
    for (const catalog of [CATALOG_EN, CATALOG_HE]) {
      expect(voiceGuard(P10_VOICE_KEYS.map((k) => [k, text(catalog, k)]))).toEqual([]);
    }
    expect(voiceGuard([['onboarding.step.1.line', `צה${GERSHAYIM}ל`], ['onboarding.step.2.line', 'fine']])).toEqual(['onboarding.step.1.line']);
    expect(P10_VOICE_KEYS).toEqual(expect.arrayContaining(['onboarding.step.1.line', 'onboarding.step.2.line', 'onboarding.step.3.line']));
  });
});
