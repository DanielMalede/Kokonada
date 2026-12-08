import * as fs from 'fs';
import * as nodePath from 'path';
import { contrastRatio } from '../../color/contrast.ts';
import { hueSeparationViolations } from '../../color/deltaE.ts';
import { srgbToOklab, type Oklab, type Srgb } from '../../color/oklab.ts';
import { hueInBand, isRed, type RedBand } from '../../color/redBand.ts';
import { mixSafe } from '../../color/mixSafe.ts';
import { breathLawViolations, type BreathLaw } from '../../motion/breathLaw.ts';
import { EXTENSIONS } from '../tokens.extensions.generated.ts';
import { BASE, DIRECTIONS, type ColorValue, type DirectionId, type Face } from '../tokens.generated.ts';

// The rules the committed tokens must keep, per direction and per face, read from the generated
// module the app uses. The never-red bands are base.neverRed, as DEC-081 ruled them, read from
// the token file rather than repeated here.

const IDS = Object.keys(DIRECTIONS) as DirectionId[];
const FACES: Face[] = ['dark', 'light'];
const CASES = IDS.flatMap((id) => FACES.map((face) => [id, face] as const));
const QUADRANTS = ['joy', 'calm', 'reflective', 'intense'] as const;

const band = (b: { hueStart: number; hueEnd: number; chromaFloor: number }): RedBand => ({
  hueFrom: b.hueStart,
  hueTo: b.hueEnd,
  chromaFloor: b.chromaFloor,
});
const DESIGN_BAND = band(BASE.neverRed.design);
const CHECK_BAND = band(BASE.neverRed.check);

const lab = (c: ColorValue): Oklab => ({ L: c.oklab[0], a: c.oklab[1], b: c.oklab[2] });
const rgb = (c: ColorValue): Srgb => [1, 3, 5].map((i) => parseInt(c.hex.slice(i, i + 2), 16) / 255) as unknown as Srgb;
/** Dark faces carry the core tier of each emotion, light faces the deep tier (designer §1.1). */
const tierFor = (face: Face) => (face === 'dark' ? 'core' : 'deep');

describe('the bands are DEC-081’s ruling', () => {
  it('base.neverRed is marked decided, with the rule the code applies', () => {
    expect(EXTENSIONS.base.neverRed).toEqual({ status: 'decided', rule: 'red iff hue in [start,end] inclusive and C >= floor' });
  });
});

// QA-063: no emotion or field hue in the red band. In float against the design band, and as the
// 8-bit hex the app paints against the check band.
describe.each(CASES)('QA-063: %s, %s face', (id, face) => {
  const colours: Array<[string, ColorValue]> = [
    ...QUADRANTS.map((q) => [`emotion.${q}.${tierFor(face)}`, BASE.emotion[q][tierFor(face)]] as [string, ColorValue]),
    ['field.restGlow', DIRECTIONS[id].color[face].field.restGlow],
  ];

  it.each(colours)('%s is clear of the design band in float and the check band as its hex', (_name, colour) => {
    expect(isRed(lab(colour), DESIGN_BAND)).toBe(false);
    expect(isRed(srgbToOklab(rgb(colour)), CHECK_BAND)).toBe(false);
  });
});

describe('QA-063 bites', () => {
  it('sRGB red is red under both bands', () => {
    expect(isRed(srgbToOklab([1, 0, 0]), DESIGN_BAND)).toBe(true);
    expect(isRed(srgbToOklab([1, 0, 0]), CHECK_BAND)).toBe(true);
  });
});

// QA-064 covers the anchors (≥ 70°). Marks never shimmer; the field's common-mode shimmer keeps field-to-mark separation ≥ emotion.minFieldMarkGap (64°).
describe('QA-064', () => {
  it.each(['core', 'deep'] as const)('the %s tier keeps every pair at least minHueGap apart', (tier) => {
    const hues = Object.fromEntries(QUADRANTS.map((q) => [q, BASE.emotion[q][tier].oklch[2]]));
    expect(hueSeparationViolations(hues, BASE.emotion.minHueGap)).toEqual([]);
  });

  it('bites: a 65° pair fails', () => {
    expect(hueSeparationViolations({ joy: 80, calm: 145 }, BASE.emotion.minHueGap)).toHaveLength(1);
  });

  /** The tightest gap between neighbouring anchor hues, round the circle. */
  const tightestAnchorGap = () => {
    const hues = QUADRANTS.map((q) => BASE.emotion[q].core.oklch[2]).sort((a, b) => a - b);
    return Math.min(...hues.map((h, i) => (i === hues.length - 1 ? hues[0] + 360 - h : hues[i + 1] - h)));
  };

  // DSN-014: on screen a field hue stays at least minFieldMarkGap from a mark of another quadrant.
  it.each(IDS)('%s: the tightest anchor gap less the shimmer is at least minFieldMarkGap', (id) => {
    expect(tightestAnchorGap() - DIRECTIONS[id].field.shimmer.deg).toBeGreaterThanOrEqual(BASE.emotion.minFieldMarkGap);
  });

  it('bites: a shimmer of 9° would leave 63°, under 64°', () => {
    expect(tightestAnchorGap() - 9).toBeLessThan(BASE.emotion.minFieldMarkGap);
  });
});

// The signed blend graph (addendum §2.4). The QA-065 sweeps over it and over the anti-aliased
// pairs live in neverRed.field.test.ts and neverRed.edges.test.ts.
const GRAPH = EXTENSIONS.base['field.graph'] as unknown as {
  edges: { straight: Array<[string, string]>; waypoint: Array<[string, string]>; restIntense: [string, string] };
};

describe('the blend graph and the bands', () => {
  // topTwoSoft can pick any two beads, so every pair of nodes needs exactly one edge.
  it('the blend graph joins every pair of nodes exactly once', () => {
    const key = (a: string, b: string) => [a, b].sort().join('-');
    const n = ['J', 'C', 'R', 'I', 'R0'];
    const listed = [...GRAPH.edges.straight, ...GRAPH.edges.waypoint, GRAPH.edges.restIntense].map(([a, b]) => key(a, b)).sort();
    expect(listed).toEqual(n.flatMap((a, i) => n.slice(i + 1).map((b) => key(a, b))).sort());
  });

  it('the design band contains the check band, and its floor is no higher', () => {
    for (let h = 0; h < 360; h += 0.25) if (hueInBand(h, CHECK_BAND)) expect(hueInBand(h, DESIGN_BAND)).toBe(true);
    expect(DESIGN_BAND.chromaFloor).toBeLessThanOrEqual(CHECK_BAND.chromaFloor);
  });
});

// DEC-081's margin rule (DSN-013): every authored colour and every sweep maximum stays at least
// neverRed.margin below the floor of each band it is checked against.
const MARGIN = BASE.neverRed.margin;
const DESIGN_LIMIT = DESIGN_BAND.chromaFloor - MARGIN;
const CHECK_LIMIT = CHECK_BAND.chromaFloor - MARGIN;

/** Every colour value in a token tree, with its path. */
function colourLeaves(node: unknown, prefix: string, out: Array<[string, ColorValue]> = []): Array<[string, ColorValue]> {
  if (node && typeof node === 'object' && 'hex' in node && 'oklab' in node) {
    out.push([prefix, node as ColorValue]);
  } else if (Array.isArray(node)) {
    node.forEach((child, i) => colourLeaves(child, `${prefix}[${i}]`, out));
  } else if (node && typeof node === 'object') {
    for (const [key, child] of Object.entries(node)) colourLeaves(child, prefix ? `${prefix}.${key}` : key, out);
  }
  return out;
}

const hueOf = (colour: Oklab) => ((((Math.atan2(colour.b, colour.a) * 180) / Math.PI) % 360) + 360) % 360;
const chromaOf = (colour: Oklab) => Math.hypot(colour.a, colour.b);

describe('DEC-081’s margin on every authored colour', () => {
  const authored: Array<[string, ColorValue]> = [
    ...colourLeaves(BASE.emotion, 'emotion'),
    ...IDS.flatMap((id) => [...colourLeaves(DIRECTIONS[id].color, `${id}.color`), ...colourLeaves(DIRECTIONS[id].elevation, `${id}.elevation`)]),
  ];

  it('the margin is 0.0005', () => {
    expect(MARGIN).toBe(0.0005);
  });

  it.each(authored)('%s keeps the margin in float and as its hex', (_path, colour) => {
    const float = lab(colour);
    if (hueInBand(hueOf(float), DESIGN_BAND)) expect(chromaOf(float)).toBeLessThanOrEqual(DESIGN_LIMIT);
    const painted = srgbToOklab(rgb(colour));
    if (hueInBand(hueOf(painted), CHECK_BAND)) expect(chromaOf(painted)).toBeLessThanOrEqual(CHECK_LIMIT);
  });
});

// DSN-019 (designer rulings §1, gaps §b): every edge ink is achromatic, or inside the ground window,
// or a near-neutral warm ink, per direction and face.
describe.each(CASES)('DSN-019 edge inks: %s, %s face', (id, face) => {
  const rule = EXTENSIONS.base['neverRed.edgeInk'] as unknown as { tokens: string[] };
  const ink = BASE.neverRed.edgeInk;
  const windowBand: RedBand = { hueFrom: BASE.neverRed.window.hueStart, hueTo: BASE.neverRed.window.hueEnd, chromaFloor: 0 };
  const warmBand: RedBand = { hueFrom: ink.hueMin, hueTo: ink.hueMax, chromaFloor: 0 };
  const colourAt = (path: string) => path.split('.').reduce<any>((node, key) => node[key], DIRECTIONS[id].color[face]) as ColorValue;

  it('lists exactly the eight edge inks, text.onInk among them', () => {
    expect(rule.tokens).toEqual([
      'text.primary',
      'text.onTint',
      'text.onInk',
      'plate.rim.base',
      'plate.rim.lit',
      'plate.ringHighlight',
      'bead.setting',
      'bead.shadow',
    ]);
  });

  it.each(rule.tokens)('%s meets the edge-ink rule', (path) => {
    const [, C, h] = colourAt(path).oklch;
    const ok = C === 0 || hueInBand(h, windowBand) || (C <= ink.maxChroma && hueInBand(h, warmBand));
    expect({ path, C, h, ok }).toEqual({ path, C, h, ok: true });
  });
});

// Designer gaps §b: text.onInk is text.onTint, so the CTA label never changes colour while mixSafe
// carries the fill from neutral to orchid to amber and back.
describe.each(CASES)('the CTA label through a mixSafe transition: %s, %s face', (id, face) => {
  it('is the same colour in every frame', () => {
    const c = DIRECTIONS[id].color[face];
    const tier = tierFor(face);
    const legs: Array<[Oklab, Oklab]> = [
      [lab(c.text.primary), lab(BASE.emotion.intense[tier])],
      [lab(BASE.emotion.intense[tier]), lab(BASE.emotion.joy[tier])],
      [lab(BASE.emotion.joy[tier]), lab(c.text.primary)],
    ];
    const labels: ColorValue[] = [];
    legs.forEach(([from, to], leg) => {
      for (let i = 0; i <= 20; i++) {
        // The fill this frame; the label is onInk only while the fill is the neutral one.
        mixSafe(from, to, i / 20, DESIGN_BAND);
        const neutral = (leg === 0 && i === 0) || (leg === 2 && i === 20);
        labels.push(neutral ? c.text.onInk : c.text.onTint);
      }
    });
    for (const label of labels) expect(label).toEqual(labels[0]);
  });
});

// QA-066 and QA-067, DEC-015 and DSN-035: rest 5–6 s, never shorter under stress, at most 10 s,
// exhale longer than inhale. DSN-032: no breath faster than 0.2 Hz.
const RULES = { restMinMs: 5000, restMaxMs: 6000, ceilingMs: 10000, stressStep: 0.01 };
const lawFor = (id: DirectionId): BreathLaw => ({
  masterPeriodMs: BASE.field.clock.T,
  nRest: DIRECTIONS[id].field.breath.nRest,
  nStress: DIRECTIONS[id].field.breath.nStress,
  inhale: DIRECTIONS[id].field.breath.inhale,
});

describe.each(IDS)('QA-066 and QA-067: %s', (id) => {
  it('the breath law keeps every rule', () => {
    expect(breathLawViolations(lawFor(id), RULES)).toEqual([]);
  });
});

describe('the breath curve', () => {
  // breathLevel implements cosine halves and nothing else, so the token must name that curve.
  it('is cosineHalves, the one breathLevel draws', () => {
    expect(BASE.breath.curve).toBe('cosineHalves');
  });
});

describe('the breath bounds', () => {
  it('the fastest breath base allows is no faster than 0.2 Hz (DSN-032)', () => {
    expect(BASE.field.clock.T / BASE.field.clock.breath.nMax).toBeGreaterThanOrEqual(5000);
  });

  it('bites: a direction breathing at nRest 13 would fail the rest band', () => {
    expect(breathLawViolations({ ...lawFor(IDS[0]), nRest: 13 }, RULES).map((v) => v.rule)).toEqual(['rest-out-of-band']);
  });
});

// QA-068 (WCAG 2.3.1) and the designer's L9 (LEDGER rev §3): a Well that hosts a Button changes state at most once per
// well.hold, so its hint and its action never swap at 3 Hz or faster, even counting every change as a flash of its own.
// A Well that hosts CommitCTA keeps DEC-174's limits instead.
describe('QA-068: the Button Well’s hold (L9)', () => {
  const changesPerSecond = (holdMs: number) => 1000 / holdMs;

  it('well.hold allows fewer than 3 changes a second', () => {
    expect(changesPerSecond(BASE.well.hold)).toBeLessThan(3);
  });

  it('bites: a hold of 300 ms would allow 3.3 changes a second', () => {
    expect(changesPerSecond(300)).toBeGreaterThanOrEqual(3);
  });
});

// Contrast by construction (designer §1.3, §1.5, §1.6, DSN-044), on the 8-bit hexes the app paints.
// Any failure here is a STOP: the values are the designer's to change, not the build's.
function pairsFor(id: DirectionId, face: Face): Array<[string, ColorValue, ColorValue, number]> {
  const c = DIRECTIONS[id].color[face];
  const d = DIRECTIONS[id];
  const tier = tierFor(face);
  const navLabelGround = d.nav.active.capsule.opacity > 0 ? c.nav.activeFill : c.nav.surface;
  return [
    ...(['ground', 'surface1', 'surface2'] as const).flatMap((s) => [
      [`text.primary on ${s}`, c.text.primary, c[s], 4.5] as [string, ColorValue, ColorValue, number],
      [`text.secondary on ${s}`, c.text.secondary, c[s], 4.5] as [string, ColorValue, ColorValue, number],
    ]),
    ['text.tertiary on surface2', c.text.tertiary, c.surface2, 4.5],
    ['text.tertiary on ground', c.text.tertiary, c.ground, 4.5],
    ['line.control on ground', c.line.control, c.ground, 3],
    ['line.control on surface2', c.line.control, c.surface2, 3],
    ['plate.rim.base against the moat (ground)', c.plate.rim.base, c.ground, 3],
    ['plate.rim.base against the ring', c.plate.rim.base, c.plate.ring, 3],
    ['plate.rim.lit against the moat (ground)', c.plate.rim.lit, c.ground, 3],
    ['plate.rim.lit against the ring', c.plate.rim.lit, c.plate.ring, 3],
    ...QUADRANTS.map((q) => [`CTA label on the ${q} ${tier} tint`, c.text.onTint, BASE.emotion[q][tier], 4.5] as [string, ColorValue, ColorValue, number]),
    ['CTA label on the neutral fill', c.text.onInk, c.text.primary, 4.5],
    ['nav active label on its ground', c.nav.activeLabel, navLabelGround, 4.5],
    ['nav inactive label on the nav surface', c.nav.inactive, c.nav.surface, 4.5],
    // The F1 gaps (designer ledger §5.9): the focus ring and the control keylines are non-text UI, 3:1 against
    // every surface they can sit on (WCAG 1.4.11); the notice's and the text field's text, 4.5:1 on their fills.
    ...(['ground', 'surface1', 'surface2'] as const).flatMap((s) => [
      [`focus ring on ${s}`, c.focus, c[s], 3] as [string, ColorValue, ColorValue, number],
      [`button keyline on ${s}`, c.button.keyline, c[s], 3] as [string, ColorValue, ColorValue, number],
      [`input keyline on ${s}`, c.input.keyline, c[s], 3] as [string, ColorValue, ColorValue, number],
    ]),
    ['focus ring on the notice surface', c.focus, c.notice.surface, 3],
    ['focus ring on the input fill', c.focus, c.input.fill, 3],
    ['input keyline against the input fill', c.input.keyline, c.input.fill, 3],
    ['text.primary on the notice surface', c.text.primary, c.notice.surface, 4.5],
    ['text.secondary on the notice surface', c.text.secondary, c.notice.surface, 4.5],
    ['text.primary on the input fill', c.text.primary, c.input.fill, 4.5],
    ['text.secondary on the input fill', c.text.secondary, c.input.fill, 4.5],
  ];
}

describe.each(CASES)('contrast: %s, %s face', (id, face) => {
  it.each(pairsFor(id, face))('%s reaches its minimum', (_what, fg, bg, minimum) => {
    expect(contrastRatio(rgb(fg), rgb(bg))).toBeGreaterThanOrEqual(minimum);
  });
});

describe('contrast bites', () => {
  it('the ring on itself is 1:1 and fails 3:1', () => {
    const ring = DIRECTIONS[IDS[0]].color.dark.plate.ring;
    expect(contrastRatio(rgb(ring), rgb(ring))).toBeLessThan(3);
  });
});

// UI-336 (D316-1): the selection highlight. Android paints selectionColor behind the selected glyphs, which keep their own
// ink, so what the reader sees is the text over the highlight composited over the surface the text sits on. Every
// selectable text (InlineNotice's body, LegalReader's meta, headings, paragraphs and list items) is text.primary or
// text.secondary on ground, surface1, surface2 or the notice surface; each pair keeps 4.5:1 (WCAG 1.4.3). The components
// paint the token's hex, so its alpha must be 1, and a highlight that matches its surface shows nothing, so it keeps a
// visible step from each (1.3:1).
const SELECTION_TEXT = 4.5;
const SELECTION_VISIBLE = 1.3;
/** `top` over `under` at top's alpha, per sRGB channel, as the compositor blends a translucent fill. */
const composite = (top: ColorValue, under: ColorValue): Srgb =>
  rgb(top).map((channel, i) => channel * top.alpha + rgb(under)[i] * (1 - top.alpha)) as unknown as Srgb;
function selectionPairs(id: DirectionId, face: Face): Array<[string, ColorValue, ColorValue]> {
  const c = DIRECTIONS[id].color[face];
  const surfaces: Array<[string, ColorValue]> = [
    ['ground', c.ground],
    ['surface1', c.surface1],
    ['surface2', c.surface2],
    ['notice.surface', c.notice.surface],
  ];
  const texts: Array<[string, ColorValue]> = [
    ['text.primary', c.text.primary],
    ['text.secondary', c.text.secondary],
  ];
  return surfaces.flatMap(([s, surface]) => texts.map(([t, text]) => [`${t} selected on ${s}`, text, surface] as [string, ColorValue, ColorValue]));
}

describe.each(CASES)('the selection highlight: %s, %s face', (id, face) => {
  const selection = (DIRECTIONS[id].color[face] as { selection?: ColorValue }).selection;

  it('is its own opaque token, not the focus ring', () => {
    expect(selection).toBeDefined();
    expect(selection!.alpha).toBe(1);
    expect(selection!.hex).not.toBe(DIRECTIONS[id].color[face].focus.hex);
  });

  it.each(selectionPairs(id, face))('%s keeps 4.5:1 composited', (_what, text, surface) => {
    expect(contrastRatio(rgb(text), composite(selection!, surface))).toBeGreaterThanOrEqual(SELECTION_TEXT);
  });

  it.each(selectionPairs(id, face).filter(([, text]) => text === DIRECTIONS[id].color[face].text.primary))(
    'the highlight under %s shows against its surface',
    (_what, _text, surface) => {
      expect(contrastRatio(composite(selection!, surface), rgb(surface))).toBeGreaterThanOrEqual(SELECTION_VISIBLE);
    },
  );
});

describe('the selection rule bites', () => {
  it('the focus token as the highlight leaves text.primary about 1:1 in every face (the D316-1 defect)', () => {
    for (const [id, face] of CASES) {
      const c = DIRECTIONS[id].color[face];
      expect(contrastRatio(rgb(c.text.primary), composite(c.focus, c.ground))).toBeLessThan(1.1);
    }
  });

  it('a half-transparent text.primary over the ground fails 4.5:1 against text.primary', () => {
    const c = DIRECTIONS[IDS[0]].color.dark;
    expect(contrastRatio(rgb(c.text.primary), composite({ ...c.text.primary, alpha: 0.5 }, c.ground))).toBeLessThan(SELECTION_TEXT);
  });

  it('a highlight equal to its surface fails the visible step', () => {
    const c = DIRECTIONS[IDS[0]].color.dark;
    expect(contrastRatio(composite(c.ground, c.ground), rgb(c.ground))).toBeLessThan(SELECTION_VISIBLE);
  });
});

// UI-337, UI-338 and UI-340 (D316-2, D316-3, D316-5), read from the source the designer edits, since the generated module
// resolves every alias to its value: one value has one source, and a component's drawn proportion is a token.
describe('one source per value (base.tokens.json)', () => {
  const source = JSON.parse(fs.readFileSync(nodePath.resolve(__dirname, '../../../../../../../design-tokens/base.tokens.json'), 'utf8'));
  const at = (dotted: string) => dotted.split('.').reduce<any>((node, key) => node?.[key], source)?.$value;

  it.each([
    ['bead.hitTarget', '{target.min}'],
    ['avatar.target', '{target.min}'],
    ['slider.hit', '{target.min}'],
    ['pager.row', '{target.min}'],
    ['icon.m', '{nav.iconSize}'],
    ['icon.stroke', '{nav.iconStroke}'],
    ['cta.radius', '{radius.pill}'],
  ])('%s is the alias %s', (token, alias) => {
    expect(at(token)).toBe(alias);
  });

  it('target.min is the one 48 the aliases resolve to', () => {
    expect(BASE.target.min).toBe(48);
    for (const v of [BASE.bead.hitTarget, BASE.avatar.target, BASE.slider.hit, BASE.pager.row]) expect(v).toBe(BASE.target.min);
  });

  it('the CTA is a pill at every font scale: cta.radius is radius.pill, which the renderer clamps to half the shorter side', () => {
    expect(BASE.cta.radius).toBe(BASE.radius.pill);
    expect(BASE.cta.radius).toBeGreaterThanOrEqual(BASE.cta.height * 2);
  });

  it('the drawn marks until the DT-10 Icon set, and the TopBar hairline, are tokens', () => {
    expect(BASE.glyph).toEqual({ infoDot: 1.5, infoBar: 0.35, closeBar: 0.75 });
    expect(BASE.topBar.hairline).toBe(1);
  });
});

describe('the brand mark sizes (P12 spec §1, charter §3)', () => {
  it('the splash mark sits on a 288 canvas: brand.mark.splashCanvas, the splash vector viewport', () => {
    expect(BASE.brand.mark).toEqual({ splash: 128, page: 80, splashCanvas: 288 });
    expect(BASE.brand.mark.splash).toBeLessThan(BASE.brand.mark.splashCanvas);
  });
});

describe('the B2 planned tokens the page lanes use (P2 §2, §8; P3 §2; P4 §2; P7 §2)', () => {
  // type.ui.meta: the metadata line (P7 §2 "source and age in type.ui.meta under each row"; P2's explain lines; P3's
  // SourceTag). It takes the caption's metrics (13 on 18, Hebrew 13 on 20, regular), so P2's explain band reads
  // "8 + two ui.meta lines" as 8 + 2 × 18 = 44 at 1.0, beside the brief's [≈40].
  it('type.ui.meta: a regular role with the caption’s metrics in both scripts, and a text role the Text component takes', () => {
    expect(BASE.type.ui.meta).toEqual(BASE.type.ui.caption);
    expect([BASE.type.ui.meta.latin.weight, BASE.type.ui.meta.hebrew.weight]).toEqual([400, 400]);
  });

  it('strip.minHeight is P2’s always-reserved strip band, 112: row 1 (row.min 56) + row 2 (target.min 48) + the 8 padding', () => {
    expect(BASE.strip).toEqual({ minHeight: 112 });
    expect(BASE.strip.minHeight).toBe(BASE.row.min + BASE.target.min + BASE.spacing['3']);
  });

  it('the cover sizes: cover.strip 48 (P2 §8 row 1), cover.receipt 64 (P4 §2), the stage clamp cover.min 200 to cover.max 360 (P3 §2)', () => {
    expect(BASE.cover).toEqual({ strip: 48, receipt: 64, min: 200, max: 360 });
    expect(BASE.cover.min).toBeLessThan(BASE.cover.max);
  });
});
