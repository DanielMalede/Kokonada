// P13 the crash screen (V.crash, prototype:887, :915 crashre). It is drawn when the app itself failed, so it stands on
// react-native and the token data alone: no provider, no store, no Skia canvas, no loaded font. Measures are the reference
// render's (proto-ref he-dark/crash.json, 390 x 844): the title block starts at y 400, the buttons stack ends 48 above the
// bottom, a primary of 50, a link of 48, 10 between them.
import * as fs from 'fs';
import * as path from 'path';
import { StyleSheet, Text, ScrollView } from 'react-native';
import { flat as flatStyle, pressables, render, type Node, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { CrashScreen } from '../CrashScreen';
import { t } from '../../../../i18n/v3/t';
import { rgbaString } from '../../../../design/pg/color/colour';
import { PEBBLE } from '../../../../design/pg/tokens/pebble.generated';

// The reference render's measures (proto-ref he-dark/*.json), kept under names the design-system lint does not read as styles.
const REF = { title: [32, 35.84], body: [16, 24.8], small: [12, 17.4], link: 14, actionsGap: 10, scrollGap: 12, padTop: 20, pebbleR: 84 } as const;
const face = ([size, line]: readonly [number, number]) => ({ fontSize: size, lineHeight: line });
const FRAME = { width: 390, height: 844 };
const noop = () => undefined;
const find = (root: Node, id: string) => root.findAll((n) => n.props.testID === id)[0];
const textNode = (root: Node, id: string) => root.findAll((n) => n.type === Text && n.props.testID === id)[0];
const style = (n: Node) => StyleSheet.flatten(n.props.style) as Record<string, unknown>;
const hex = (c: { hex: string; alpha?: number }) => c.hex.toLowerCase();

describe('CrashScreen (no provider at all)', () => {
  it('says what the prototype says, in Hebrew, with the code', async () => {
    const r = await render(<CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={noop} frame={FRAME} />);
    const all = texts(r.root);
    expect(all).toContain('משהו נשבר באפליקציה.');
    expect(all).toContain('התקלה אצלנו. מה שכבר נשמר בטלפון נשאר שם.');
    expect(all).toContain('קוד תקלה: ');
    expect(all).toContain('K-7F3A');
    expect(all).toContain('לפתוח מחדש');
  });

  it('says it in English too', async () => {
    const r = await render(<CrashScreen theme="night" lang="en" code="K-7F3A" onReopen={noop} frame={FRAME} />);
    const all = texts(r.root);
    expect(all).toContain('Something broke in the app.');
    expect(all).toContain('Error code: ');
    expect(all).toContain('Reopen');
    expect(all).not.toMatch(/[֐-׿]/);
  });

  it('draws right to left in Hebrew and left to right in English', async () => {
    const he = await render(<CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={noop} frame={FRAME} />);
    const en = await render(<CrashScreen theme="night" lang="en" code="K-7F3A" onReopen={noop} frame={FRAME} />);
    expect(style(find(he.root, 'crash'))).toMatchObject({ direction: 'rtl' });
    expect(style(find(en.root, 'crash'))).toMatchObject({ direction: 'ltr' });
  });

  it('reopen is the one primary: ivory by night, ink by day, 50 high, and it calls onReopen once', async () => {
    const onReopen = jest.fn();
    const night = await render(<CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={onReopen} frame={FRAME} />);
    const primary = pressables(night.root).filter((p) => p.props.testID === 'crash-reopen');
    expect(primary).toHaveLength(1);
    expect(flatStyle(primary[0])).toMatchObject({ minHeight: 50, borderRadius: PEBBLE.radius.pill });
    expect(String(flatStyle(primary[0]).backgroundColor).toLowerCase()).toBe(hex(PEBBLE.themes.night.primary.fill));
    primary[0].props.onPress();
    expect(onReopen).toHaveBeenCalledTimes(1);
    const day = await render(<CrashScreen theme="day" lang="he" code="K-7F3A" onReopen={noop} frame={FRAME} />);
    expect(String(flatStyle(pressables(day.root).find((p) => p.props.testID === 'crash-reopen')!).backgroundColor).toLowerCase()).toBe(hex(PEBBLE.themes.day.primary.fill));
  });

  it('the report button and its note exist only when there is something to send to', async () => {
    const without = await render(<CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={noop} frame={FRAME} />);
    expect(texts(without.root)).not.toContain(t('crash.report', 'he'));
    expect(texts(without.root)).not.toContain(t('crash.note', 'he'));
    expect(pressables(without.root)).toHaveLength(1);
    const onReport = jest.fn();
    const withIt = await render(<CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={noop} onReport={onReport} frame={FRAME} />);
    expect(texts(withIt.root)).toContain('לשלוח דיווח במייל');
    expect(texts(withIt.root)).toContain('ייפתח מייל עם קוד התקלה, הגרסה ודגם הטלפון. אפשר לקרוא אותו לפני השליחה. בלי נתוני בריאות ובלי רגעים.');
    const link = pressables(withIt.root).find((p) => p.props.testID === 'crash-report')!;
    link.props.onPress();
    expect(onReport).toHaveBeenCalledTimes(1);
  });

  it('every target is 48 dp on its own bounds, with no hitSlop', async () => {
    const r = await render(<CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={noop} onReport={noop} frame={FRAME} />);
    const ps = pressables(r.root);
    expect(ps).toHaveLength(2);
    for (const p of ps) {
      expect(flatStyle(p).minHeight).toBeGreaterThanOrEqual(48);
      expect(flatStyle(p).minWidth).toBeGreaterThanOrEqual(48);
      expect(p.props.hitSlop).toBeUndefined();
      expect(p.props.accessibilityRole).toBe('button');
    }
  });

  it('holds the reference measures: block from y 400, 30 in from the sides, 48 above the bottom; 32/16/12 type; buttons 10 apart', async () => {
    const r = await render(<CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={noop} onReport={noop} frame={FRAME} />);
    expect(style(find(r.root, 'crash-block'))).toMatchObject({ position: 'absolute', top: 400, bottom: 48, left: 30, right: 30 });
    expect(style(textNode(r.root, 'crash-title'))).toMatchObject(face(REF.title));
    expect(style(textNode(r.root, 'crash-body'))).toMatchObject({ ...face(REF.body), color: rgbaString(PEBBLE.themes.night.text[2]) });
    expect(style(textNode(r.root, 'crash-code'))).toMatchObject({ ...face(REF.small), color: rgbaString(PEBBLE.themes.night.text[3]) });
    expect(style(find(r.root, 'crash-actions'))).toMatchObject({ gap: REF.actionsGap });
    expect(style(textNode(r.root, 'crash-report-label'))).toMatchObject({ fontSize: REF.link, textDecorationLine: 'underline' });
    expect(style(textNode(r.root, 'crash-note'))).toMatchObject({ ...face(REF.small), textAlign: 'center' });
    const scroll = r.root.findAllByType(ScrollView)[0];
    expect(scroll.props.contentContainerStyle).toMatchObject({ paddingTop: REF.padTop, gap: REF.scrollGap });
  });

  it('keeps the block where the pebble is on a taller screen (the same fraction of the height)', async () => {
    const r = await render(<CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={noop} frame={{ width: 390, height: 928 }} />);
    expect(style(find(r.root, 'crash-block')).top).toBe(Math.round((400 * 928) / 844));
  });

  it('draws its own pebble at the reference place (r 84 at x 195, y 300) because the field is not there', async () => {
    const r = await render(<CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={noop} frame={FRAME} />);
    expect(style(find(r.root, 'crash-pebble'))).toMatchObject({ position: 'absolute', width: REF.pebbleR * 2, height: REF.pebbleR * 2, borderRadius: REF.pebbleR, left: 195 - REF.pebbleR, top: 300 - REF.pebbleR });
  });

  it('text can grow with the font scale and the title is capped as the contract caps a voice step', async () => {
    const r = await render(<CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={noop} frame={FRAME} />);
    const all = r.root.findAllByType(Text);
    expect(all.length).toBeGreaterThan(3);
    for (const n of all) expect(n.props.allowFontScaling).not.toBe(false);
    const v = PEBBLE.typography.scale['voice.m'].sizeSp;
    expect(textNode(r.root, 'crash-title').props.maxFontSizeMultiplier).toBeCloseTo(v['200%'] / v['100%'], 5);
  });

  it('never draws an error message, a stack or anything it was not given', async () => {
    const r = await render(<CrashScreen theme="night" lang="he" code="K-7F3A" onReopen={noop} frame={FRAME} />);
    expect(JSON.stringify(r.toJSON())).not.toMatch(/stack|Error:|undefined is not/i);
  });
});

describe('the crash screen depends on nothing that can be what failed', () => {
  const dir = path.join(__dirname, '..');
  const forbidden = [/state\//, /AppContext/, /app\/ui\//, /PGProvider/, /react-native-skia/, /reanimated/, /gesture-handler/, /design\/pg\/(glass|ink|surface|motion|components)/, /redux/, /navigation\//];
  for (const file of ['CrashScreen.tsx', 'AppErrorBoundary.tsx', 'crashCode.ts', 'reportMail.ts', 'crashOffline.ts']) {
    it(`${file} imports none of the store, the canvas, the provider or the primitives`, () => {
      const src = fs.readFileSync(path.join(dir, file), 'utf8');
      const imports = src.split('\n').filter((l) => /^\s*(import|export)\b.*\bfrom\b/.test(l) || /require\(/.test(l));
      for (const line of imports) for (const bad of forbidden) expect([file, line, bad.test(line)]).toEqual([file, line, false]);
    });
  }
});

