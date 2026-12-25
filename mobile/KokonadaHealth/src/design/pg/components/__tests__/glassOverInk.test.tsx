// The glass controls that lie on a screen are glass to the ink canvas too (prototype :41, .gs has a backdrop-filter wherever it
// is): each one tells the surface where it is, so the canvas blurs behind it and holds the light down there; inside a sheet it
// asks for nothing and keeps the same look.
import React from 'react';
import { act } from 'react-test-renderer';
import { byTestId, flat, mount } from '../../__tests__/__fixtures__/render';
import { GlassPanel, GlassSinkContext, type GlassSink } from '../../glass/GlassPanel';
import { Field } from '../../../../app/ui/forms';
import { IconButton } from '../Bars';
import { SecondaryButton } from '../Buttons';
import { glassLook } from '../glassStyle';
import { PILL } from '../metrics';
import { Segmented } from '../Selection';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

const noop = () => undefined;
const CASES: [string, React.ReactElement, string, 'panel' | 'button'][] = [
  ['the glass pill', <SecondaryButton key="p" label="עצירה" onPress={noop} />, 'secondaryCta', 'button'],
  ['the glass action', <SecondaryButton key="c" size="cta" label="עצירה" onPress={noop} />, 'secondaryCta', 'button'],
  ['the round glass button', <IconButton key="i" icon="play" glassDp={72} accessibilityLabel="נגינה" onPress={noop} />, 'secondaryCta', 'button'],
  ['the segmented track', <Segmented key="s" items={[{ id: 'a', label: 'א' }, { id: 'b', label: 'ב' }]} value="a" onChange={noop} />, 'tiles', 'panel'],
  ['the text field', <Field key="f" label="מייל" value="" onChangeText={noop} />, 'tiles', 'panel'],
];

describe('the glass controls over the ink', () => {
  it.each(CASES)('%s registers its place with the canvas, and takes no blur inside a layer', (_name, element, usage, kind) => {
    const set = jest.fn(() => true);
    const sink: GlassSink = { set, remove: noop, origin: () => ({ x: 0, y: 0 }) };
    const { root } = mount(<GlassSinkContext.Provider value={sink}>{element}</GlassSinkContext.Provider>, { blur: true });
    const panel = root.findByType(GlassPanel);
    expect([panel.props.usage, panel.props.kind ?? 'panel']).toEqual([usage, kind]);
    const view = panel.findAll((n) => n.instance && typeof n.instance.measureInWindow === 'function' && n.props.onLayout)[0];
    view.instance.measureInWindow = (cb: (x: number, y: number) => void) => cb(22, 300);
    act(() => view.props.onLayout({ nativeEvent: { layout: { width: 120, height: 48 } } }));
    expect(set).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ x: 22, y: 300, width: 120, height: 48, usage }));
  });

  it('a pill in a sheet is painted as before: the control border and the scrim under its fill', () => {
    const { root } = mount(<GlassSinkContext.Provider value={null}><SecondaryButton label="ביטול" onPress={noop} testID="b" /></GlassSinkContext.Provider>);
    const face = flat(byTestId(root, 'b.visual').props.style);
    expect(face).toMatchObject({ borderRadius: PILL, minHeight: 40 });
    const env = jest.requireActual<typeof import('../../theme/PGProvider')>('../../theme/PGProvider');
    let look: object = {};
    function Probe() { look = flat(glassLook(env.usePG(), PILL, 'button')); return null; }
    mount(<Probe />);
    expect(face).toMatchObject(look);
  });
});
