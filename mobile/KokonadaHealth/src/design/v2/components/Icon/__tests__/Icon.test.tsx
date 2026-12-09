import React from 'react';
import { I18nManager, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { Icon, iconPlan, type IconProps } from '../Icon.tsx';
import { ICONS, type IconSource } from '../iconSet.ts';

// The Icon (F10 group C, the DT-10 port): one glyph of the icon set, drawn from its source's shapes at an icon.* size with
// the icon.stroke token, in a text or caller-given token ink. Decorative only: the control around it carries the name.
// Drawn with plain views, never a Skia canvas per icon (the designer's DT-10 rule); its shapes come from iconSet.ts,
// which iconSet.test.ts holds equal to design-tokens/icons/*.svg.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;
const S = BASE.icon.stroke;
const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;

function mount(props: IconProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <Icon {...props} />
      </DirectionProvider>,
    );
  });
  const root = r.root.find((n) => isHost(n) && n.props.testID === (props.testID ?? 'icon'));
  const parts = r.root.findAll((n) => isHost(n) && typeof n.props.testID === 'string' && /\.part\.\d+$/.test(n.props.testID));
  return { r, root, parts, unmount: () => act(() => r.unmount()) };
}

afterEach(() => jest.restoreAllMocks());

describe('iconPlan: the source’s shapes on the icon’s own box', () => {
  it('a line is one bar whose two rounded ends sit on the source’s end points, scaled to the size', () => {
    const src: IconSource = { grid: 24, mirrorInRtl: false, shapes: [{ kind: 'line', from: [6, 6], to: [18, 18] }] };
    for (const size of [BASE.icon.xs, BASE.icon.s, BASE.icon.m]) {
      const [bar] = iconPlan(src, size, S);
      if (bar.kind !== 'bar') throw new Error('not a bar');
      const k = size / 24;
      const half = (bar.width - S) / 2;
      const cx = bar.left + bar.width / 2;
      const cy = bar.top + bar.height / 2;
      const a = (bar.rotate * Math.PI) / 180;
      const ends = [[cx - half * Math.cos(a), cy - half * Math.sin(a)], [cx + half * Math.cos(a), cy + half * Math.sin(a)]];
      expect(ends.every(([x, y], i) => close(x, (i === 0 ? 6 : 18) * k) && close(y, (i === 0 ? 6 : 18) * k))).toBe(true);
      expect([bar.height, bar.radius]).toEqual([S, S / 2]);
    }
  });

  it('a polyline is one bar per segment, so its joins are the bars’ round ends', () => {
    const plan = iconPlan(ICONS.check, BASE.icon.m, S);
    expect(plan.map((p) => p.kind)).toEqual(['bar', 'bar']);
    const back = iconPlan(ICONS.back, BASE.icon.m, S);
    expect(back.map((p) => p.kind)).toEqual(['bar', 'bar']);
  });

  it('a ring is a circle of 2r × scale + the stroke, its keyline the stroke; a dot is 2r × scale, filled', () => {
    const k = BASE.icon.s / 24;
    const plan = iconPlan(ICONS.info, BASE.icon.s, S);
    expect(plan.map((p) => p.kind)).toEqual(['ring', 'dot', 'bar']);
    const [ring, dot] = plan;
    if (ring.kind !== 'ring' || dot.kind !== 'dot') throw new Error('wrong parts');
    expect(close(ring.size, 2 * 9 * k + S) && close(ring.left + ring.size / 2, 12 * k) && close(ring.top + ring.size / 2, 12 * k)).toBe(true);
    expect(ring.border).toBe(S);
    expect(close(dot.size, 2 * 1.125 * k) && close(dot.top + dot.size / 2, 8 * k)).toBe(true);
  });

  it('an arc is the top half of a ring, clipped at its diameter, with a round cap on each end', () => {
    const k = BASE.icon.s / 24;
    const plan = iconPlan(ICONS.person, BASE.icon.s, S);
    expect(plan.map((p) => p.kind)).toEqual(['ring', 'arc', 'dot', 'dot']);
    const arc = plan[1];
    const source = ICONS.person.shapes[1];
    if (arc.kind !== 'arc' || source.kind !== 'arc') throw new Error('not an arc');
    const cy = source.centre[1];
    expect(close(arc.ring, 2 * 7 * k + S) && close(arc.width, arc.ring) && close(arc.height, 7 * k + S / 2)).toBe(true);
    expect(close(arc.left + arc.width / 2, 12 * k) && close(arc.top + arc.height, cy * k)).toBe(true);
    const caps = plan.slice(2).map((d) => (d.kind === 'dot' ? [d.left + d.size / 2, d.top + d.size / 2, d.size] : []));
    expect(caps.every(([x, y, s], i) => close(x, (i === 0 ? 5 : 19) * k) && close(y, cy * k) && s === S)).toBe(true);
  });
});

describe('Icon: the glyph', () => {
  it.each(['xs', 's', 'm'] as const)('size %s is the icon.%s token, square', (size) => {
    const view = mount({ name: 'close', size });
    expect(flat(view.root)).toMatchObject({ width: BASE.icon[size], height: BASE.icon[size] });
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: every part in the tone’s text token, text.primary by default', (face) => {
    for (const [tone, hex] of [[undefined, T.color[face].text.primary.hex], ['secondary', T.color[face].text.secondary.hex], ['onInk', T.color[face].text.onInk.hex]] as const) {
      const view = mount({ name: 'person', size: 's', tone }, face);
      expect(view.parts.length).toBe(4);
      for (const p of view.parts) {
        // An arc's ink is on the ring inside its clip.
        const s = flat(p);
        const ink = s.backgroundColor ?? s.borderColor ?? flat((p.children as Node[])[0]).borderColor;
        expect([tone, ink]).toEqual([tone, hex]);
      }
      view.unmount();
    }
  });

  it('a caller’s token colour overrides the tone (the nav’s own nav.* inks)', () => {
    const view = mount({ name: 'check', color: T.color.light.nav.inactive });
    for (const p of view.parts) expect(flat(p).backgroundColor).toBe(T.color.light.nav.inactive.hex);
    view.unmount();
  });

  it('is decorative: hidden from TalkBack, never touchable, no role or label', () => {
    const view = mount({ name: 'info', size: 's' });
    expect(view.root.props.accessibilityElementsHidden).toBe(true);
    expect(view.root.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(view.root.props.pointerEvents).toBe('none');
    for (const n of view.r.root.findAll(isHost)) expect([n.props.accessibilityRole, n.props.accessibilityLabel]).toEqual([undefined, undefined]);
    view.unmount();
  });

  it('lays its parts out left to right whatever the page’s direction; only the back and forward chevrons mirror, and only in RTL', () => {
    for (const rtl of [false, true]) {
      jest.replaceProperty(I18nManager, 'isRTL', rtl);
      for (const name of Object.keys(ICONS) as (keyof typeof ICONS)[]) {
        const view = mount({ name });
        const s = flat(view.root);
        expect([rtl, name, s.direction]).toEqual([rtl, name, 'ltr']);
        expect([rtl, name, s.transform]).toEqual([rtl, name, rtl && (name === 'back' || name === 'chevron') ? [{ scaleX: -1 }] : undefined]);
        view.unmount();
      }
    }
  });

  it('draws the plan it computes: each part at its plan’s place and size', () => {
    const view = mount({ name: 'person', size: 'm' });
    const plan = iconPlan(ICONS.person, BASE.icon.m, S);
    expect(view.parts.map((p) => [flat(p).left, flat(p).top])).toEqual(plan.map((p) => [p.left, p.top]));
    view.unmount();
  });
});
