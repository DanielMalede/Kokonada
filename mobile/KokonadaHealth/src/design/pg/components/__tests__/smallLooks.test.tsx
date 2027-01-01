// The small looks of the last whole-prototype check (UI-1158) and the roles of a chip and of a note that carries a failure (UI-1156).
import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';
import { byTestId, findPressables, flat, mount } from '../../__tests__/__fixtures__/render';
import { SW } from '../../__tests__/__fixtures__/swatches';
import { neutralPalette } from '../../color/mood';
import { GlassPanel, GlassSinkContext, type GlassSink } from '../../glass/GlassPanel';
import { GlassRegistry } from '../../glass/glassModel';
import { InkCanvas } from '../../ink/InkCanvas';
import { DisclosurePlate, Note } from '../Bars';
import { SecondaryButton } from '../Buttons';
import { Avatar } from '../Orb';
import { Chip, StepBar } from '../Selection';
import { SheetFrame } from '../layers';
import { Toast } from '../Toast';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());
const noop = () => undefined;

describe('chips and pills to a screen reader', () => {
  it('a chip of a group where several can be chosen is a checkbox (:1232, :1265); a single choice stays a pressed button (:948)', () => {
    const one = (el: React.ReactElement) => findPressables(mount(el).root)[0].props;
    expect(one(<Chip label="רוק" multi selected onPress={noop} />)).toMatchObject({ accessibilityRole: 'checkbox', accessibilityState: { checked: true } });
    expect(one(<Chip label="רוק" exclude selected={false} onPress={noop} />)).toMatchObject({ accessibilityRole: 'checkbox', accessibilityState: { checked: false } });
    expect(one(<Chip label="1990" selected onPress={noop} />)).toMatchObject({ accessibilityRole: 'button', accessibilityState: { selected: true } });
  });
  it('a pill that answers a question is a radio not chosen yet (FITC :1400); any other is a button', () => {
    const one = (el: React.ReactElement) => findPressables(mount(el).root)[0].props;
    expect(one(<SecondaryButton label="כן" radio onPress={noop} />)).toMatchObject({ accessibilityRole: 'radio', accessibilityState: { checked: false } });
    expect(one(<SecondaryButton label="כן" onPress={noop} />).accessibilityRole).toBe('button');
  });
  it('a note that carries a failure is told at once as an alert; any other waits its turn', () => {
    const said = (el: React.ReactElement) => byTestId(mount(el).root, 'n.words').props;
    expect(said(<Note testID="n" alert>לא נשמר.</Note>)).toMatchObject({ accessibilityLiveRegion: 'assertive', accessibilityRole: 'alert' });
    const waits = said(<Note testID="n">נשמר.</Note>);
    expect(waits.accessibilityLiveRegion).toBe('polite');
    expect(waits.accessibilityRole).toBeUndefined();
  });
});

describe('small looks', () => {
  it('a chip that cannot be chosen is at the prototype\'s .4 (:1232)', () => {
    const { root } = mount(<Chip label="x" multi disabled selected={false} onPress={noop} testID="c" />);
    expect(root.findAll((n) => typeof n.type === 'string' && flat(n.props.style).opacity === 0.4).length).toBeGreaterThan(0);
  });

  it.each(['night', 'day'] as const)('%s: a step that is not chosen is the prototype\'s dark blue (.step5 i :141: --s2 has no day value)', (theme) => {
    const { root } = mount(<StepBar steps={5} value={2} onChange={noop} accessibilityLabel="גיוון" />, { theme });
    const dots = byTestId(root, 'stepBar.0.dot').findAll((n) => typeof n.type === 'string' && flat(n.props.style).backgroundColor === SW.STEP_OFF);
    expect(dots.length).toBeGreaterThan(0);
  });

  it('the avatar\'s letter has the prototype\'s two shadows by night (.mp :124: 0 0 8 at .7, 0 1 2 at .8) and none by day (:205)', () => {
    const letters = (theme: 'night' | 'day') => mount(<Avatar initial="ד" onPress={noop} />, { theme }).root.findAll((n) => (n.type as unknown) === 'Text').map((n) => flat(n.props.style));
    const night = letters('night');
    expect(night.map((s) => [s.textShadowColor, (s.textShadowOffset as { height: number }).height, s.textShadowRadius])).toEqual([[SW.LETTER_HALO, 0, 4], [SW.LETTER_EDGE, 1, 1]]);
    const day = letters('day');
    expect(day).toHaveLength(1);
    expect(day[0].textShadowRadius).toBe(0);
  });

  it('the letter under the letter is never read', () => {
    expect(byTestId(mount(<Avatar initial="ד" onPress={noop} />).root, 'avatar.halo').props).toMatchObject({ importantForAccessibility: 'no', accessibilityElementsHidden: true });
  });

  it('the toast stands where it is told: only what has a place of its own from the bottom rises for three buttons (:192), and the root says so', () => {
    const at = (bottom: number) => {
      const { root } = mount(<Toast text="נשמר" place={{ bottom: 166 }} />, { insets: { top: 0, bottom, start: 0, end: 0 } });
      return root.findAll((n) => typeof n.type === 'string' && n.props.style !== undefined && flat(n.props.style).position === 'absolute' && flat(n.props.style).bottom !== undefined).map((n) => StyleSheet.flatten(n.props.style).bottom)[0];
    };
    expect([at(0), at(48)]).toEqual([166, 166]);
  });

  it('a sheet is at most 88% of the screen, or as much as it says (the shared moment\'s 94%, :664); the whole of it at 200%', () => {
    const at = (fontScale: number, maxFraction?: number) => flat(byTestId(mount(<SheetFrame testID="s" maxFraction={maxFraction} />, { fontScale }).root, 's.panel').props.style).maxHeight as number;
    const all = at(2);
    expect(at(1) / all).toBeCloseTo(0.88, 5);
    expect(at(1, 0.94) / all).toBeCloseTo(0.94, 5);
    expect(at(2, 0.94)).toBe(all);
  });

  it('the legal plate is blurred at its own 14 (.aib :108), the tiles beside it at 18', () => {
    const registry = new GlassRegistry({ width: 390, height: 844 });
    const sink: GlassSink = { set: (id, r) => registry.set(id, r), remove: (id) => registry.remove(id), origin: () => ({ x: 0, y: 0 }) };
    const m = mount(<GlassSinkContext.Provider value={sink}><GlassPanel usage="tiles" radius={20} /><DisclosurePlate testID="notice">שירות AI</DisclosurePlate></GlassSinkContext.Provider>, { blur: true });
    m.root.findAllByType(GlassPanel).forEach((panel, i) => {
      const view = panel.findAll((n) => n.instance && typeof n.instance.measureInWindow === 'function' && n.props.onLayout)[0];
      view.instance.measureInWindow = (cb: (x: number, y: number) => void) => cb(22, 40 + i * 80);
      act(() => view.props.onLayout({ nativeEvent: { layout: { width: 346, height: 44 } } }));
    });
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<InkCanvas width={390} height={844} theme="night" palette={neutralPalette('night')} tMs={0} frozen pebble={null} glass={registry.rects()} blur field={null} entry={false} mk={1} breathing />); });
    const filters = tree.root.findAll((n) => n.type === ('BackdropFilter' as never)).map((n) => n.props.filter.props.blur);
    act(() => tree.unmount());
    expect(filters).toEqual([18, 14]);
  });
});
