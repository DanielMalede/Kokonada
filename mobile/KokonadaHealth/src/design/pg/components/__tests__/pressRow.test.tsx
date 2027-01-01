// The rows, groups and small parts the v3 pages share, held to docs/build-plan/prototype.html (its line beside each fact) and to
// the reference renders' measures (346 wide groups, 52 rows, 17/12 padding, 13/18.2 sub lines).
import React from 'react';
import { Animated, Dimensions, Image, ScrollView } from 'react-native';
import { act } from 'react-test-renderer';
import fs from 'node:fs';
import path from 'node:path';
import { GlassPanel } from '../../glass/GlassPanel';
import { byTestId, findPressable, findPressables, flat, mount, rerender, textOf } from '../../__tests__/__fixtures__/render';
import { BackBar, IconButton, SheetHead } from '../Bars';
import { PrimaryButton, QuietButton, SecondaryButton, WidePill } from '../Buttons';
import { Consequences } from '../Consequences';
import { CoachMark, Shimmer, Skeleton } from '../Moments';
import { Avatar, MiniPebble, orbStops } from '../Orb';
import { DIRECTIONAL, DIRECTION_NAMES, DirectionGlyph, ExpandGlyph, GLYPH_NAMES, PGGlyph } from '../PGGlyph';
import { PRESS_WASH } from '../paint';
import { EqualPair } from '../ErasureDialog';
import { SystemInsetsContext } from '../../../v2/insets/systemInsets';
import { DialogCard, SheetFrame } from '../layers';
import { srgbToHex } from '../../color/colour';
import { PGText } from '../PGText';
import { SystemSheetBody } from '../SystemSheet';
import { Row, RowGroup, SectionHead, ToggleRow } from '../Rows';
import { Chip, Segmented, StepBar } from '../Selection';
import { TabBar } from '../TabBar';
import { Toggle } from '../Toggle';
import glyphs from '../../../../../scripts/icons/glyphs.json';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

const val = (v: unknown) => (typeof v === 'number' ? v : (v as { __getValue(): number }).__getValue());
const noop = () => undefined;
/** The named parts of a style, in that order. */
const parts = (style: unknown, ...names: string[]) => names.map((n) => (style as Record<string, unknown>)[n]);
const hex = (r: number, g: number, b: number) => srgbToHex([r / 255, g / 255, b / 255]);
const grey = (level: number) => hex(level, level, level);

describe('a row (.row :49-51, :117-119)', () => {
  it('is 52 high with 12 by 17 padding, its title 16/500 and its sub line 13 on 18.2', () => {
    const { root } = mount(<Row title="הגדרות מוזיקה" sub="באמצע" onPress={noop} testID="r" />);
    const box = root.findAll((n) => typeof n.type === 'string' && flat(n.props.style).minHeight === 52)[0];
    expect(parts(flat(box.props.style), 'paddingHorizontal', 'paddingVertical', 'gap')).toEqual([17, 12, 12]);
    const [title, sub] = root.findAll((n) => (n.type as unknown) === 'Text').map((n) => flat(n.props.style));
    expect(parts(title, 'fontSize', 'fontWeight')).toEqual([16, '500']);
    expect(sub.fontSize).toBe(13);
    expect(sub.lineHeight).toBeCloseTo(18.2, 5);
  });
  it('colours while it is held, over .2 s, and never scales; under reduced motion the colour is just there', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const { root } = mount(<Row title="x" onPress={noop} testID="r" />);
    act(() => findPressable(root).props.onPressIn());
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 1, duration: 200, useNativeDriver: true }));
    expect(flat(byTestId(root, 'r.wash').props.style).backgroundColor).toBe(PRESS_WASH.night);
    timing.mockClear();
    const still = mount(<Row title="x" onPress={noop} testID="r" />, { reducedMotion: true });
    act(() => findPressable(still.root).props.onPressIn());
    expect(timing).not.toHaveBeenCalled();
    expect(val(flat(byTestId(still.root, 'r.wash').props.style).opacity)).toBe(1);
    timing.mockRestore();
  });
  it('what presses and what does not, of each kind the prototype gives a press (:116-121)', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const press = (el: React.ReactElement, env = {}) => {
      const { root } = mount(el, env);
      timing.mockClear();
      act(() => findPressables(root)[0].props.onPressIn());
      return timing.mock.calls.map((c) => { const how = c[1] as { toValue: number; duration: number }; return [how.toValue, how.duration]; });
    };
    const scales: Record<string, React.ReactElement> = {
      cta: <SecondaryButton size="cta" label="x" onPress={noop} />, pill: <SecondaryButton label="x" onPress={noop} />, solid: <PrimaryButton label="x" onPress={noop} />, qb: <QuietButton label="x" onPress={noop} />,
      chip: <Chip label="x" selected={false} onPress={noop} />, seg3: <Segmented items={[{ id: 'a', label: 'a' }, { id: 'b', label: 'b' }]} value="a" onChange={noop} />, step5: <StepBar steps={5} value={0} onChange={noop} accessibilityLabel="x" />,
      tab: <TabBar items={[{ id: 'a', label: 'a', icon: 'tabNow' }, { id: 'b', label: 'b', icon: 'tabBody' }, { id: 'c', label: 'c', icon: 'tabArchive' }]} value="a" onChange={noop} />,
    };
    for (const [kind, el] of Object.entries(scales)) {
      expect([kind, press(el)]).toEqual([kind, [[0.98, 100]]]);
      expect([kind, press(el, { reducedMotion: true })]).toEqual([kind, []]);
    }
    for (const row of [<Row title="x" onPress={noop} />, <ToggleRow title="x" value onChange={noop} />, <Toggle label="x" value onChange={noop} />]) expect(press(row)).toEqual([[1, 200]]);
    timing.mockRestore();
  });
  it('has the arrow only when it opens something and nothing else stands at its end', () => {
    const arrows = (el: React.ReactElement) => mount(el).root.findAll((n) => n.props?.testID === 'r.chevron' && typeof n.type === 'string').length;
    expect(arrows(<Row title="x" onPress={noop} testID="r" />)).toBe(1);
    expect(arrows(<Row title="x" testID="r" />)).toBe(0);
    expect(arrows(<Row title="x" onPress={noop} value="עברית" testID="r" />)).toBe(0);
  });
  it('a group is one glass tile with a hairline between two rows and none around them; null rows take none', () => {
    const { root } = mount(<RowGroup><Row title="a" />{null}<Row title="b" />{false}<Row title="c" /></RowGroup>);
    expect(root.findByType(GlassPanel).props).toMatchObject({ usage: 'tiles', radius: 21 });
    expect(root.findAll((n) => n.props?.testID === 'hairline' && typeof n.type === 'string')).toHaveLength(2);
  });
  it('a switch row is one switch', () => {
    const onChange = jest.fn();
    const { root } = mount(<ToggleRow title="התראות" value={false} onChange={onChange} />);
    const p = findPressable(root);
    expect(p.props.accessibilityRole).toBe('switch');
    expect(p.props.accessibilityState).toMatchObject({ checked: false });
    act(() => p.props.onPress());
    expect(onChange).toHaveBeenCalledWith(true);
  });
  it('a section head is 12.5/500 with .03em (:122)', () => {
    const { root } = mount(<SectionHead testID="h">חיבורים</SectionHead>);
    const s = flat(byTestId(root, 'h').props.style);
    expect(parts(s, 'fontSize', 'fontWeight', 'letterSpacing')).toEqual([12.5, '500', 0.375]);
  });
});

describe('the glass buttons', () => {
  it('a cta is 50 high at 16/500, a pill 40 high at 14/500, both on glass and in a 48dp view (:51-52)', () => {
    for (const [size, height, font] of [['cta', 50, 16], ['pill', 40, 14]] as const) {
      const { root } = mount(<SecondaryButton size={size} label="ביטול" onPress={noop} />);
      const v = flat(byTestId(root, 'secondaryButton.visual').props.style);
      expect(v.minHeight).toBe(height);
      expect(v.backgroundColor).not.toBe('transparent');
      expect(v.borderRadius).toBeGreaterThanOrEqual(99);
      expect(flat(root.findAll((n) => (n.type as unknown) === 'Text')[0].props.style)).toMatchObject({ fontSize: font, fontWeight: '500' });
      expect(Number(flat(findPressable(root).props.style).minHeight)).toBeGreaterThanOrEqual(48);
    }
  });
  it('a caps label is 12/600 with .06em on the pill, .05em alone, and the pill keeps its 40 in 48 (:537, :943, :548, :640)', () => {
    const text = (el: React.ReactElement) => flat(mount(el).root.findAll((n) => (n.type as unknown) === 'Text')[0].props.style);
    const pill = text(<SecondaryButton caps label="OPEN SPOTIFY" onPress={noop} />);
    expect([pill.fontSize, pill.fontWeight]).toEqual([12, '600']);
    expect(pill.letterSpacing).toBeCloseTo(0.72, 5);
    const alone = text(<PGText caps step="caption">PLAY ON SPOTIFY</PGText>);
    expect([alone.fontSize, alone.fontWeight]).toEqual([12, '600']);
    expect(alone.letterSpacing).toBeCloseTo(0.6, 5);
    expect(flat(byTestId(mount(<SecondaryButton caps label="OPEN SPOTIFY" onPress={noop} />).root, 'secondaryButton.visual').props.style).minHeight).toBe(40);
  });
  it('a cta may carry a quieter second part, 14 at text.2, 10 from it, under one name (:1267)', () => {
    const { root } = mount(<SecondaryButton size="cta" label="ואיך עכשיו?" second="· לסמן על הלוח, לא חובה" onPress={noop} />);
    const [first, second] = root.findAll((n) => (n.type as unknown) === 'Text');
    expect(flat(first.props.style).fontSize).toBe(16);
    expect(parts(flat(second.props.style), 'fontSize', 'fontWeight')).toEqual([14, '500']);
    expect(flat(second.props.style).color).not.toBe(flat(first.props.style).color);
    expect(findPressable(root).props.accessibilityLabel).toBe('ואיך עכשיו? · לסמן על הלוח, לא חובה');
  });
  it('the steer is 56 high, two buttons, none chosen at rest (:124-131)', () => {
    const { root } = mount(<Segmented kind="steer" items={[{ id: '-1', label: 'רך יותר' }, { id: '1', label: 'חי יותר' }]} value={null} onChange={noop} testID="steer" />);
    expect(flat(byTestId(root, 'steer.track').props.style).minHeight).toBe(56);
    expect(findPressables(root).map((p) => [p.props.accessibilityRole, p.props.accessibilityState.selected])).toEqual([['button', false], ['button', false]]);
    expect(parts(flat(root.findAll((n) => (n.type as unknown) === 'Text')[0].props.style), 'fontSize', 'fontWeight')).toEqual([15, '500']);
  });
});

describe('the icons', () => {
  it('every glyph has its four files, and a source drawing', () => {
    expect([...GLYPH_NAMES].sort()).toEqual(Object.keys(glyphs).sort());
    for (const n of GLYPH_NAMES) for (const k of ['', '@2x', '@3x', '@4x']) expect(fs.existsSync(path.join(__dirname, `../../../../../assets/glyphs/${n}${k}.png`))).toBe(true);
  });
  it('an arrow points the other way in English; the transport does not', () => {
    const flip = (name: (typeof GLYPH_NAMES)[number], direction: 'rtl' | 'ltr') => flat(mount(<PGGlyph name={name} />, { direction }).root.findByType(Image).props.style).transform;
    expect(DIRECTIONAL).toEqual(['back', 'chevron']);
    // As drawn is an array too: a transform that is taken away crashes the phone when the language changes (PGGlyph.direction.test.tsx).
    expect(flip('back', 'rtl')).toEqual([{ scaleX: 1 }]);
    expect(flip('back', 'ltr')).toEqual([{ scaleX: -1 }]);
    expect(flip('next', 'ltr')).toEqual([{ scaleX: 1 }]);
  });
  it('a back bar and an icon button are 48dp presses with a name', () => {
    const { root } = mount(<><BackBar label="חזרה" onPress={noop} /><IconButton icon="close" accessibilityLabel="סגירה" onPress={noop} /><SheetHead title="הסט הבא" onClose={noop} closeLabel="סגירת הגיליון" /></>);
    expect(findPressables(root).map((p) => p.props.accessibilityLabel)).toEqual(['חזרה', 'סגירה', 'סגירת הגיליון']);
    for (const p of findPressables(root)) expect(flat(p.props.style)).toMatchObject({ minWidth: 48, minHeight: 48 });
  });
});

describe('the small pebbles (:443, :446, :702)', () => {
  it('fill from the palette: white-ish accent, dark second, dark first at night; paper tones by day', () => {
    const p = { p: grey(0x64), s: grey(0xc8), a: grey(0) };
    expect(orbStops(p, 'night').map((c) => c.toLowerCase())).toEqual([grey(0x40), grey(0x78), grey(0x24)]);
    expect(orbStops(p, 'day').map((c) => c.toLowerCase())).toEqual([grey(0xff), grey(0x66), grey(0x93)]);
  });
  it('the avatar is 36 in a 48dp press; a moment is 44 with a dot per tap, up and to the right for a lively pleasant one', () => {
    const av = mount(<Avatar initial="ד" accessibilityLabel="האזור האישי" onPress={noop} />);
    expect(flat(byTestId(av.root, 'avatar.orb').props.style)).toMatchObject({ width: 36, height: 36 });
    const { root } = mount(<MiniPebble points={[{ valence: 1, arousal: 1 }]} />);
    const d = flat(byTestId(root, 'mini-pebble.dot').props.style);
    expect(d.left).toBeCloseTo(44 * 0.82 - 4, 5);
    expect(d.top).toBeCloseTo(44 * (0.5 - 0.32) - 4, 5);
  });
});

describe('what lives in time', () => {
  it('the light of a skeleton loops every 1.6 s on the UI thread, and rests under reduced motion (:102)', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const lay = (m: ReturnType<typeof mount>) => act(() => byTestId(m.root, 'shimmer').props.onLayout({ nativeEvent: { layout: { width: 300, height: 70 } } }));
    lay(mount(<Shimmer />));
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ duration: 1600, useNativeDriver: true }));
    timing.mockClear();
    lay(mount(<Shimmer />, { reducedMotion: true }));
    expect(timing).not.toHaveBeenCalled();
    timing.mockRestore();
  });
  it('a skeleton is a block with the light over it (.skel :919), or with `pulse` a plain glass card and no light (:573)', () => {
    const drawn = (el: React.ReactElement) => { const { root } = mount(el); return [root.findAll((n) => n.props?.testID === 'shimmer' && typeof n.type === 'string').length, root.findAllByType(GlassPanel).length]; };
    expect(drawn(<Skeleton heightDp={64} />)).toEqual([1, 0]);
    expect(drawn(<Skeleton heightDp={64} pulse={1} />)).toEqual([0, 1]);
  });
  it('the coach mark says its step, points down, and its presses are 48dp', () => {
    const skip = jest.fn();
    const { root } = mount(<CoachMark title="נגיעה בלוח מסמנת" step={1} steps={3} stepsLabel="שלב 1 מתוך 3" arrow="down" actions={[{ label: 'דילוג', onPress: skip }]} />);
    expect(byTestId(root, 'coach.arrow')).toBeDefined();
    act(() => findPressable(root).props.onPress());
    expect(skip).toHaveBeenCalledTimes(1);
    expect(textOf(root)).toContain('נגיעה בלוח מסמנת');
  });
  it('the line that cannot be undone is the strong one', () => {
    const { root } = mount(<Consequences items={[{ text: 'הנקודות' }, { text: 'אי אפשר לשחזר.', strong: true }]} />);
    expect(root.findAll((n) => (n.type as unknown) === 'Text').map((n) => flat(n.props.style).fontWeight)).toEqual(['400', '600']);
  });
});

describe('what a control owes a keyboard, and a layer its reader', () => {
  it('a control in focus has a 2dp ring in the full ink, 2 off it, and none before or after (:35)', () => {
    const { root } = mount(<IconButton icon="close" accessibilityLabel="x" onPress={noop} testID="i" />);
    const ring = () => flat(byTestId(root, 'i').props.style).outlineWidth;
    expect(ring()).toBeUndefined();
    act(() => findPressable(root).props.onFocus({}));
    expect(parts(flat(byTestId(root, 'i').props.style), 'outlineWidth', 'outlineOffset', 'borderRadius')).toEqual([2, 2, 12]);
    act(() => findPressable(root).props.onBlur({}));
    expect(ring()).toBeUndefined();
  });
  it('the ivory pill of a row is 40 high, 14/600, in a 48dp press (.pill.gs.solid)', () => {
    const { root } = mount(<PrimaryButton size="pill" label="לחבר" onPress={noop} testID="p" />);
    expect(flat(byTestId(root, 'p').props.style)).toMatchObject({ minHeight: 48 });
    expect(root.findAll((n) => typeof n.type === 'string' && flat(n.props.style).minHeight === 40)).toHaveLength(1);
    expect(flat(root.findAll((n) => (n.type as unknown) === 'Text')[0].props.style).fontSize).toBe(14);
  });
  it('a link is the quiet button with a line under its words (.link :56)', () => {
    const line = (el: React.ReactElement) => flat(mount(el).root.findAll((n) => (n.type as unknown) === 'Text')[0].props.style).textDecorationLine;
    expect(line(<QuietButton label="ביטול" underline onPress={noop} />)).toBe('underline');
    expect(line(<QuietButton label="ביטול" onPress={noop} />)).toBeUndefined();
  });
  it('the bar of a sheet says there is more under it until 4dp of the end (.morebelow :206, :1421)', () => {
    const { root } = mount(<SheetFrame actions={<IconButton icon="close" accessibilityLabel="x" onPress={noop} />}><Row title="a" /></SheetFrame>);
    const body = root.findByType(ScrollView);
    const cue = () => root.findAll((n) => n.props?.testID === 'more-below' && typeof n.type === 'string').length;
    expect(cue()).toBe(0);
    act(() => { body.props.onLayout({ nativeEvent: { layout: { height: 400 } } }); body.props.onContentSizeChange(300, 600); });
    expect(cue()).toBe(1);
    act(() => body.props.onScroll({ nativeEvent: { contentOffset: { x: 0, y: 197 } } }));
    expect(cue()).toBe(0);
    act(() => { body.props.onScroll({ nativeEvent: { contentOffset: { x: 0, y: 0 } } }); body.props.onContentSizeChange(300, 403); });
    expect(cue()).toBe(0);
  });
  it('a drawing of an Android sheet has a plain ground, 24 corners, no handle, no glass and the system face (SYS :1043)', () => {
    const { root } = mount(<SheetFrame system testID="s"><SystemSheetBody note="המחשה" title="לאפשר?" actions={[{ label: 'לאפשר', onPress: noop, filled: true }, { label: 'לא לאפשר', onPress: noop }]} /></SheetFrame>);
    expect(parts(flat(byTestId(root, 's.panel').props.style), 'backgroundColor', 'borderTopLeftRadius').map((v) => (typeof v === 'string' ? v.toLowerCase() : v))).toEqual([hex(0x1d, 0x23, 0x26), 24]);
    expect(root.findAllByType(GlassPanel)).toHaveLength(0);
    expect(root.findAll((n) => n.props?.testID === 's.handle')).toHaveLength(0);
    for (const n of root.findAll((x) => (x.type as unknown) === 'Text')) expect(String(flat(n.props.style).fontFamily)).toMatch(/^sans-serif/);
    expect(findPressables(root)).toHaveLength(2);
  });
});

describe('large text and the keyboard', () => {
  const pair = [{ testID: 'a', label: 'ביטול', onPress: noop }, { testID: 'b', label: 'למחוק את הכל עכשיו', onPress: noop }] as const;
  it('two equal buttons stand in a column once a label takes a second line (STACK2 :1104), and stay there', () => {
    const { root } = mount(<EqualPair buttons={pair} testID="p" />);
    const dir = () => flat(byTestId(root, 'p').props.style).flexDirection;
    const label = () => root.findAll((n) => (n.type as unknown) === 'Text')[1];
    expect(dir()).toBe('row');
    act(() => label().props.onTextLayout({ nativeEvent: { lines: [{}] } }));
    expect(dir()).toBe('row');
    act(() => label().props.onTextLayout({ nativeEvent: { lines: [{}, {}] } }));
    expect(dir()).toBe('column');
    expect(label().props.onTextLayout).toBeUndefined();
  });
  it('a long sheet is 86% high, and the whole screen from 130% text; at 200% any sheet may take it (.fsL, .fs2 :212)', () => {
    const at = (fontScale: number, tall: boolean) => flat(byTestId(mount(<SheetFrame tall={tall} testID="s" />, { fontScale }).root, 's.panel').props.style);
    const full = at(1.3, true);
    expect(at(1, true).height as number).toBeCloseTo((full.height as number) * 0.86, 3);
    expect(full.borderTopLeftRadius).toBe(0);
    expect(at(1.3, false).maxHeight as number).toBeCloseTo((full.height as number) * 0.88, 3);
    expect(at(2, false).maxHeight).toBe(full.height);
  });
  it('the bar of buttons starts 16 over the end of a sheet and 12 over the end of a dialog (.sbar, .acts :152-153)', () => {
    const over = (el: React.ReactElement) => parts(flat(byTestId(mount(el).root, 'bar').props.style), 'marginTop', 'paddingTop');
    expect(over(<SheetFrame actionsTestID="bar" actions={<PGText step="label">x</PGText>} />)).toEqual([-16, 16]);
    expect(over(<DialogCard actionsTestID="bar" actions={<PGText step="label">x</PGText>} />)).toEqual([-12, 12]);
  });
  it('a sheet never reaches under the keyboard or over the top of the window (.kbd :196)', () => {
    const insets = { top: 24, bottom: 0, start: 0, end: 0, keyboard: 900 };
    const { root } = mount(<SystemInsetsContext.Provider value={insets}><SheetFrame testID="s" /></SystemInsetsContext.Provider>);
    const { height } = Dimensions.get('window');
    expect(flat(byTestId(root, 's.panel').props.style).maxHeight).toBeLessThanOrEqual(Math.max(0, height - 900));
  });
  it.each(['rtl', 'ltr'] as const)('%s: a row stacks its value under its label from 130% text (.fsL :209, UI-871)', (direction) => {
    const at = (fontScale: number) => {
      const { root } = mount(<RowGroup><Row title="שפה" value="עברית" testID="r" /></RowGroup>, { fontScale, direction });
      const row = root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'r')[0];
      const value = root.findAll((n) => (n.type as unknown) === 'Text').find((n) => textOf(n) === 'עברית')!;
      return { row: flat(row.props.style).flexDirection, align: flat(value.props.style).textAlign };
    };
    expect(at(1.29)).toEqual({ row: 'row', align: 'right' });
    expect(at(1.3)).toEqual({ row: 'column', align: 'left' });
  });
  it('a pill under a stacked row is 48 high, 40 at the end of one (:209)', () => {
    const high = (wide: boolean) => flat(byTestId(mount(<WidePill.Provider value={wide}><SecondaryButton label="חיבור" onPress={noop} /></WidePill.Provider>).root, 'secondaryButton.visual').props.style).minHeight;
    expect([high(false), high(true)]).toEqual([40, 48]);
  });
  it.each(['rtl', 'ltr'] as const)('%s: a row with a cover puts its end on a line of its own from 130% text, under the words (.fsL :210)', (direction) => {
    const end = (fontScale: number) => {
      const { root } = mount(<Row cover leading={null} title="Slow Water" sub="Mira Lund" trailing={<PGText step="caption">PLAY</PGText>} onPress={noop} testID="r" />, { fontScale, direction });
      const own = root.findAll((n) => n.props?.testID === 'r.end' && typeof n.type === 'string');
      const wraps = root.findAll((n) => typeof n.type === 'string' && flat(n.props.style).flexWrap === 'wrap').length;
      return [wraps, own.map((n) => [...parts(flat(n.props.style), 'flexBasis', 'paddingStart'), textOf(n)])];
    };
    expect(end(1.29)).toEqual([0, []]);
    expect(end(1.3)).toEqual([1, [['100%', 52, 'PLAY']]]);
  });
  it('a switch goes under its words at 200% (.t200 :204)', () => {
    const wrap = (fontScale: number) => mount(<ToggleRow title="x" value onChange={noop} />, { fontScale }).root.findAll((n) => typeof n.type === 'string' && flat(n.props.style).flexWrap === 'wrap').length;
    expect(wrap(1.3)).toBe(0);
    expect(wrap(2)).toBe(1);
  });
  it('the five directions have a line each, turned in English (DGLY :1246)', () => {
    expect(DIRECTION_NAMES).toEqual(['upsoft', 'auto', 'stay', 'down', 'up']);
    const look = (direction: 'rtl' | 'ltr') => flat(byTestId(mount(<DirectionGlyph name="up" testID="d" />, { direction }).root, 'd').props.style);
    expect(look('rtl')).toMatchObject({ width: 40, height: 24, opacity: 0.8 });
    expect(look('rtl').transform).toEqual([{ scaleX: 1 }]);
    expect(look('ltr').transform).toEqual([{ scaleX: -1 }]);
  });
});

describe('the arrow of a line that opens (:512)', () => {
  it('turns over in .3 s when it opens, and at once under reduced motion', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const m = mount(<ExpandGlyph open={false} />);
    expect(timing).not.toHaveBeenCalled();
    rerender(m, <ExpandGlyph open />);
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 1, duration: 300, useNativeDriver: true }));
    timing.mockClear();
    const still = mount(<ExpandGlyph open={false} />, { reducedMotion: true });
    rerender(still, <ExpandGlyph open />, { reducedMotion: true });
    expect(timing).not.toHaveBeenCalled();
    timing.mockRestore();
  });
});
