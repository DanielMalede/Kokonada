// The v3 theme module reads track 1's generated Pebble & Glass tokens (MB-412): no colour or scale value is copied into it,
// so it cannot drift from design-tokens/pebble.tokens.json, and every value the screens read is the token's.
import * as fs from 'fs';
import * as path from 'path';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { bodyColors, layout, moodColors, radius, rgba, spacing, themes, type as typeScale } from '../pebble';

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'pebble.ts'), 'utf8');
const col = (c: { hex: string; alpha?: number }) => (c.alpha === undefined ? c.hex : rgba({ hex: c.hex, alpha: c.alpha }));

describe('the v3 theme is the generated tokens', () => {
  it('spells no colour literal', () => {
    expect(SOURCE.match(/#[0-9A-Fa-f]{3,8}\b/g) ?? []).toEqual([]);
  });

  it.each(['night', 'day'] as const)('%s: every theme colour is the token\'s', (theme) => {
    const t = PEBBLE.themes[theme];
    const c = themes[theme];
    expect(rgba(c.ground)).toBe(col(t.ground));
    expect([rgba(c.text1), rgba(c.text2), rgba(c.text3)]).toEqual([col(t.text[1]), col(t.text[2]), col(t.text[3])]);
    expect(rgba(c.hairline)).toBe(col(t.hairline));
    expect(rgba(c.scrim)).toBe(col(t.scrim));
    expect(rgba(c.glassBorder)).toBe(col(t.glass.border));
    expect(rgba(c.sheetFill)).toBe(col(t.glass.fallbackSheetFill));
    expect(rgba(c.controlBorder)).toBe(col(t.controlBorder));
    expect(rgba(c.focusRing)).toBe(col(t.focusRing));
    expect([rgba(c.primaryFill), rgba(c.primaryText)]).toEqual([col(t.primary.fill), col(t.primary.text)]);
    expect([rgba(c.primaryDisabledBorder), rgba(c.primaryDisabledText)]).toEqual([col(t.primary.disabled.border), col(t.primary.disabled.text)]);
    expect([rgba(c.chipFill), rgba(c.selectedRing)]).toEqual([col(t.selected.chipFill), col(t.selected.ring)]);
    expect([rgba(c.noticeFill), rgba(c.noticeText), rgba(c.noticeBorder)]).toEqual([col(t.disclosureNotice.fill), col(t.disclosureNotice.text), col(t.disclosureNotice.border)]);
    expect(rgba(c.coachFill)).toBe(col(t.coach.fill));
    expect(c.neutral).toEqual({ p: t.neutralPalette.p.hex, s: t.neutralPalette.s.hex, a: t.neutralPalette.a.hex });
  });

  it('the mood anchors and the body words are the token\'s, both themes', () => {
    for (const theme of ['night', 'day'] as const) {
      for (const [k, a] of Object.entries(PEBBLE.color.mood.anchors)) expect(moodColors[theme][k as keyof typeof moodColors.night]).toEqual(a[theme]);
      for (const [k, b] of Object.entries(PEBBLE.color.mood.body)) expect(bodyColors[theme][k as keyof typeof bodyColors.night]).toEqual(b[theme]);
    }
  });

  it('layout, spacing, radius and type are the token\'s', () => {
    expect(layout.touchTargetMin).toBe(PEBBLE.layout.touchTargetMin);
    expect(layout.screenTop).toBe(PEBBLE.layout.screenPadding.top);
    expect(layout.tabBarWidth).toBe(PEBBLE.layout.tabBar.widthDp);
    expect(layout.plateMax).toBe(PEBBLE.layout.plate.maxDiameterDp);
    expect(spacing.sheet.padX).toBe(PEBBLE.spacing.sheet.padXDp);
    expect(radius.sheetTop).toBe(PEBBLE.radius.sheetTop);
    expect(typeScale.body).toBe(PEBBLE.typography.scale.body.sizeSp['100%']);
    expect(typeScale.families.voice).toBe(PEBBLE.typography.families.voice);
  });
});
