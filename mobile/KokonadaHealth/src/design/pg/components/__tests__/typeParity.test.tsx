// The shared parts' text against the prototype's own CSS (docs/build-plan/prototype.html, the line beside each): size, weight, line
// height in font sizes and letter spacing in em.
import React from 'react';
import { PEBBLE } from '../../tokens/pebble.generated';
import { flat, mount } from '../../__tests__/__fixtures__/render';
import { SheetHead } from '../Bars';
import { ErasureDialog, Row, SectionHead, Txt } from '../../../../app/ui/primitives';
import { QuietButton, SecondaryButton } from '../Buttons';
import { ConsequenceHead, Consequences } from '../Consequences';
import { Chip, Segmented } from '../Selection';
import { Toast } from '../Toast';
import { Toggle } from '../Toggle';

const noop = () => undefined;
type Spec = readonly [size: number, weight: number, line: number, em: number];
const read = (el: React.ReactElement, words: string): Spec => {
  const { root } = mount(el);
  const t = root.findAll((n) => (n.type as unknown) === 'Text' && n.children.length === 1 && n.children[0] === words)[0];
  const s = flat(t.props.style) as { fontSize: number; fontWeight: string; lineHeight: number; letterSpacing?: number };
  const round = (v: number) => Math.round(v * 1000) / 1000;
  return [s.fontSize, Number(s.fontWeight), round(s.lineHeight / s.fontSize), round((s.letterSpacing ?? 0) / s.fontSize)];
};
const W = 'מילים';

const CASES: [string, React.ReactElement, Spec][] = [
  ['.app :32', <Txt key="1">{W}</Txt>, [16, 400, 1.45, 0]],
  ['.h1 :46', <Txt key="2" v="voiceM">{W}</Txt>, [32, 400, 1.12, 0]],
  ['.serif 24 (:430)', <Txt key="3" v="voiceS">{W}</Txt>, [24, 400, 1.45, 0]],
  ['a sheet title (:639)', <SheetHead key="4" title={W} />, [24, 400, 1.45, 0]],
  ['a dialog title (:653)', <ErasureDialog key="5" title={W} lines={[]} cannotRestore="אי אפשר לשחזר." confirm="ג" cancel="ד" onConfirm={noop} onCancel={noop} />, [24, 400, 1.45, 0]],
  ['.aib :108', <Txt key="6" v="notice">{W}</Txt>, [13, 400, 1.3, 0]],
  ['.lbl :127', <SectionHead key="7">{W}</SectionHead>, [12.5, 500, 1.45, 0.03]],
  ['.row b :52', <Row key="8" title={W} />, [16, 500, 1.45, 0]],
  ['.row small :122', <Row key="9" title="א" sub={W} />, [13, 400, 1.4, 0]],
  ['a switch row, .row b', <Toggle key="10" label={W} value={false} onChange={noop} />, [16, 500, 1.45, 0]],
  ['a switch row, .row small', <Toggle key="11" label="א" description={W} value={false} onChange={noop} />, [13, 400, 1.4, 0]],
  ['.pill :53', <SecondaryButton key="12" label={W} onPress={noop} />, [14, 500, 1.45, 0]],
  ['.cta :54', <SecondaryButton key="13" size="cta" label={W} onPress={noop} />, [16, 500, 1.45, 0]],
  ['.qb :114', <QuietButton key="14" label={W} onPress={noop} />, [14, 400, 1.45, 0]],
  ['PLAY ON SPOTIFY :548', <Txt key="15" v="caption" caps>{W}</Txt>, [12, 600, 1.45, 0.05]],
  ['.chip :77', <Chip key="16" label={W} selected={false} onPress={noop} />, [14, 400, 1.45, 0]],
  ['.seg :159', <Segmented key="17" items={[{ id: 'a', label: W }, { id: 'b', label: 'ב' }]} value="b" onChange={noop} />, [14, 400, 1.45, 0]],
  ['.seg chosen :159', <Segmented key="18" items={[{ id: 'a', label: W }, { id: 'b', label: 'ב' }]} value="a" onChange={noop} />, [14, 600, 1.45, 0]],
  ['.steer :130', <Segmented key="19" kind="steer" items={[{ id: 'a', label: W }, { id: 'b', label: 'ב' }]} value={null} onChange={noop} />, [15, 500, 1.1, 0]],
  ['.steer small :132', <Segmented key="20" kind="steer" items={[{ id: 'a', label: 'א', sub: W }, { id: 'b', label: 'ב' }]} value="a" onChange={noop} />, [12, 400, 1.1, 0]],
  ['.cq :145', <Consequences key="21" items={[{ text: W }]} />, [14, 400, 1.5, 0]],
  ['.cq li.irr :148', <Consequences key="22" items={[{ text: W, strong: true }]} />, [14, 600, 1.5, 0]],
  ['.cqh :156', <ConsequenceHead key="23">{W}</ConsequenceHead>, [12.5, 500, 1.45, 0.03]],
  ['.toast :85', <Toast key="24" text={W} place={{ bottom: 166 }} />, [14, 400, 1.4, 0]],
];

describe('the text of the shared parts is the prototype\'s', () => {
  it.each(CASES)('%s', (_name, el, spec) => {
    expect(read(el, W)).toEqual(spec);
  });

  it('the mark of a chosen "not this" chip is as strong as a check (.chip.nox::before :78)', () => {
    const { root } = mount(<Chip label={W} exclude selected onPress={noop} />);
    const mark = root.findAll((n) => n.props?.testID === 'chip.check' && typeof n.type === 'string')[0];
    expect(flat(mark.props.style).fontWeight).toBe(String(PEBBLE.typography.extra.weight600));
  });
});
