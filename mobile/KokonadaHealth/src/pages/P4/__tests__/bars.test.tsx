import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider.tsx';
import { DIRECTIONS } from '../../../design/v2/tokens/tokens.generated.ts';
import { CeilingBar } from '../components/CeilingBar.tsx';
import { AttainmentBar } from '../components/AttainmentBar.tsx';

// P4's two bars (spec §2 "CeilingBar and AttainmentBar"): ink only, no number, one a11y node each, mirrored in RTL
// through start/end, and never a NaN width.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss.color.dark;

function mount(el: React.ReactElement) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<DirectionProvider direction="abyss" face="dark">{el}</DirectionProvider>);
  });
  const byId = (id: string) => r.root.find((n) => isHost(n) && n.props.testID === id);
  const all = () => r.root.findAll(isHost);
  return { r, byId, all };
}

const texts = (nodes: Node[]) => nodes.filter((n) => (n.type as unknown) === 'Text').flatMap((n) => [].concat(n.props.children)).filter((c) => typeof c === 'string') as string[];

describe('CeilingBar', () => {
  const el = (over: object = {}) => (
    <CeilingBar label="Energy" lowWord="Calm" highWord="Lively" floor={0.2} ceiling={0.7} legend="Shaded: left out of this set." script="latin" testID="ceiling" {...over} />
  );

  it('the band spans floor to ceiling from the start edge; the excluded ends are hatched', () => {
    const v = mount(el());
    expect(flat(v.byId('ceiling.band'))).toMatchObject({ position: 'absolute', start: '20%', width: '50%' });
    expect(flat(v.byId('ceiling.below'))).toMatchObject({ position: 'absolute', start: 0, width: '20%', overflow: 'hidden' });
    expect(flat(v.byId('ceiling.above'))).toMatchObject({ position: 'absolute', start: '70%', width: '30%', overflow: 'hidden' });
    expect(flat(v.byId('ceiling.capTick'))).toMatchObject({ position: 'absolute', start: '70%', backgroundColor: T.text.primary.hex });
  });

  it('a floor of 0 draws no lower hatch and no floor tick', () => {
    const v = mount(el({ floor: 0 }));
    expect(v.r.root.findAll((n) => isHost(n) && n.props.testID === 'ceiling.below')).toHaveLength(0);
    expect(v.r.root.findAll((n) => isHost(n) && n.props.testID === 'ceiling.floorTick')).toHaveLength(0);
  });

  it('is one a11y node, words only, no number anywhere', () => {
    const v = mount(el());
    const root = v.byId('ceiling');
    expect(root.props.accessible).toBe(true);
    expect(root.props.accessibilityLabel).toBe('Energy, Calm, Lively');
    const words = texts(v.all());
    expect(words).toEqual(expect.arrayContaining(['Energy', 'Calm', 'Lively', 'Shaded: left out of this set.']));
    for (const w of words) expect(w).not.toMatch(/[0-9%]/);
  });

  it('the legend shows only when given', () => {
    const v = mount(el({ legend: null }));
    expect(texts(v.all())).not.toContain('Shaded: left out of this set.');
  });

  it.each([[Number.NaN, 0.5], [0.2, 2], [0.8, 0.3]])('an invalid range (%p, %p) draws nothing', (floor, ceiling) => {
    const v = mount(el({ floor, ceiling }));
    expect(v.r.root.findAll((n) => isHost(n) && n.props.testID === 'ceiling')).toHaveLength(0);
  });
});

describe('AttainmentBar', () => {
  const el = (over: object = {}) => <AttainmentBar label="Acoustic" lowWord="Less" highWord="More" value={0.3} script="latin" testID="att" {...over} />;

  it('a solid text.primary fill from the start edge to the value', () => {
    const v = mount(el());
    expect(flat(v.byId('att.fill'))).toMatchObject({ position: 'absolute', start: 0, width: '30%', backgroundColor: T.text.primary.hex });
  });

  it('is one a11y node with no number', () => {
    const v = mount(el());
    expect(v.byId('att').props.accessible).toBe(true);
    expect(v.byId('att').props.accessibilityLabel).toBe('Acoustic, Less, More');
    for (const w of texts(v.all())) expect(w).not.toMatch(/[0-9%]/);
  });

  it('without end words (brightness), only the label', () => {
    const v = mount(el({ lowWord: undefined, highWord: undefined, label: 'Brightness, from your points' }));
    expect(v.byId('att').props.accessibilityLabel).toBe('Brightness, from your points');
  });

  it.each([Number.NaN, -0.1, 1.01, Infinity])('an invalid value %p draws nothing', (value) => {
    const v = mount(el({ value }));
    expect(v.r.root.findAll((n) => isHost(n) && n.props.testID === 'att')).toHaveLength(0);
  });
});
