import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { beadPaint } from '../../Bead/beadModel.ts';
import type { PlatePoint } from '../../Plate/geometry.ts';
import { MomentMark, type MomentMarkProps } from '../MomentMark.tsx';

// MomentMark (P8 §2 "MomentMark", P8-D B, DSN-017, DSN-025; B3D-23): a small static lens of a session's own points.
//
//   · A 40 dp lens (spacing.9): plate.ring fill with a flat plate.rim.width rim in plate.rim.base.
//   · 1–3 beads of 8 dp (spacing.3), each filled with the hero group's own placement colour (beadModel's beadPaint, never
//     reimplemented), in a bead.setting.width ring of bead.setting.
//   · Placed by wheelGeometry with R = 20 − 4 (DSN-025), y up.
//   · Always LTR (the coordinates equal the LTR capture under RTL); no halo, depth, motion or field. With no points the
//     lens is drawn alone. Hidden from TalkBack: the row's label speaks the points.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;
const SIDE = BASE.spacing['9'];
const BEAD = BASE.spacing['3'];
const RING = T.bead.setting.width;
const R = SIDE / 2 - BEAD / 2; // DSN-025: R = 20 − 4
/** DSN-025's placement, written out: the unit disc, y up, onto the lens; a point outside the disc sits on its rim. */
function expectedAt(p: PlatePoint) {
  const r = Math.hypot(p.x, p.y);
  const [x, y] = r > 1 ? [p.x / r, p.y / r] : [p.x, p.y];
  return { x: SIDE / 2 + x * R, y: SIDE / 2 - y * R };
}

function mount(props: MomentMarkProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <MomentMark {...props} />
      </DirectionProvider>,
    );
  });
  const id = props.testID ?? 'momentMark';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const beads = () => r.root.findAll((n) => isHost(n) && typeof n.props.testID === 'string' && /^momentMark\.bead\.\d$/.test(n.props.testID));
  return { r, byId, beads, unmount: () => act(() => r.unmount()) };
}

const ANCHORS: readonly PlatePoint[] = [
  { x: 0.8, y: 0.5 },
  { x: -0.6, y: 0.6 },
  { x: -0.5, y: -0.7 },
];

describe('MomentMark', () => {
  it.each(['dark', 'light'] as const)('%s: the lens is spacing.9, plate.ring with a plate.rim.width rim in plate.rim.base', (face) => {
    const view = mount({ points: [] }, face);
    expect(flat(view.byId(''))).toMatchObject({
      width: SIDE,
      height: SIDE,
      borderRadius: SIDE / 2,
      backgroundColor: T.color[face].plate.ring.hex,
      borderWidth: BASE.plate.rim.width,
      borderColor: T.color[face].plate.rim.base.hex,
    });
    expect(view.beads()).toEqual([]);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: each bead is 8 dp in the placement colour, in a bead.setting ring, at wheelGeometry’s place with R = 20 − 4', (face) => {
    const view = mount({ points: ANCHORS }, face);
    expect(view.beads()).toHaveLength(3);
    ANCHORS.forEach((point, i) => {
      const at = expectedAt(point);
      const paint = beadPaint('abyss', face, point);
      // The beads sit inside the lens's border box; the rim is inside the lens, so the content origin is the rim's width in.
      expect(flat(view.byId(`.bead.${i}`))).toMatchObject({
        position: 'absolute',
        left: at.x - BEAD / 2 - RING - BASE.plate.rim.width,
        top: at.y - BEAD / 2 - RING - BASE.plate.rim.width,
        width: BEAD + 2 * RING,
        height: BEAD + 2 * RING,
        borderRadius: BEAD / 2 + RING,
        borderWidth: RING,
        borderColor: paint.setting,
      });
      expect(flat(view.byId(`.bead.${i}.fill`))).toMatchObject({ width: BEAD, height: BEAD, borderRadius: BEAD / 2, backgroundColor: paint.fill });
    });
    view.unmount();
  });

  it('a point at the centre takes the neutral bead, as the hero does', () => {
    const view = mount({ points: [{ x: 0, y: 0 }] });
    expect(flat(view.byId('.bead.0.fill')).backgroundColor).toBe(beadPaint('abyss', 'dark', { x: 0, y: 0 }).fill);
    view.unmount();
  });

  it('a point outside the disc sits on the lens’s rim circle, as the hero reads it', () => {
    const view = mount({ points: [{ x: 3, y: 4 }] });
    const at = expectedAt({ x: 0.6, y: 0.8 });
    expect(flat(view.byId('.bead.0'))).toMatchObject({ left: at.x - BEAD / 2 - RING - BASE.plate.rim.width, top: at.y - BEAD / 2 - RING - BASE.plate.rim.width });
    view.unmount();
  });

  it('y is up: a point above the centre is drawn above it', () => {
    const view = mount({ points: [{ x: 0, y: 0.9 }] });
    expect(flat(view.byId('.bead.0')).top).toBeLessThan(SIDE / 2 - BEAD / 2 - RING - BASE.plate.rim.width);
    view.unmount();
  });

  it('never more than three beads, and a point that is not finite is not drawn', () => {
    const view = mount({ points: [...ANCHORS, { x: 0.1, y: 0.1 }] });
    expect(view.beads()).toHaveLength(3);
    view.unmount();
    const bad = mount({ points: [{ x: Number.NaN, y: 0 }, { x: 0.2, y: Number.POSITIVE_INFINITY }, ANCHORS[0]] });
    expect(bad.beads()).toHaveLength(1);
    expect(flat(bad.byId('.bead.0.fill')).backgroundColor).toBe(beadPaint('abyss', 'dark', ANCHORS[0]).fill);
    bad.unmount();
  });

  it('always LTR: the lens lays out left to right under any page direction, so RTL coordinates equal the LTR capture', () => {
    const view = mount({ points: ANCHORS });
    expect(flat(view.byId('')).direction).toBe('ltr');
    view.unmount();
  });

  it('decorative and still: hidden from TalkBack and from touch; no shadow and no transform', () => {
    const view = mount({ points: ANCHORS });
    const lens = view.byId('');
    expect([lens.props.importantForAccessibility, lens.props.accessibilityElementsHidden, lens.props.pointerEvents]).toEqual(['no-hide-descendants', true, 'none']);
    const styles = view.r.root.findAll(isHost).map(flat);
    expect(styles.filter((s) => s.boxShadow !== undefined || s.transform !== undefined || s.elevation !== undefined)).toEqual([]);
    view.unmount();
  });
});
