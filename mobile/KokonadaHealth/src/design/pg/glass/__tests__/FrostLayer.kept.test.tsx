// The frosted picture of the screen lives only as long as the overlay that asked for it (resilience review, C-10): one that
// arrives after its overlay has closed is dropped, and the next overlay starts with none and takes its own.
import React from 'react';
import { act } from 'react-test-renderer';
import { mount, rerender } from '../../__tests__/__fixtures__/render';
import { FrostLayer } from '../FrostLayer';

const mockCapture = jest.fn();
const mockMakeFrost = jest.fn();
jest.mock('@shopify/react-native-skia', () => ({ ...require('../../__tests__/__fixtures__/skiaMock').skiaMock(), makeImageFromView: (ref: unknown) => mockCapture(ref) }));
jest.mock('../frost', () => ({ ...jest.requireActual('../frost'), makeFrost: (...args: unknown[]) => mockMakeFrost(...args) }));

const PANEL = { x: 22, y: 200, width: 346, height: 300 };
const screen = { name: 'screen' } as never;
const layer = (key: string) => <FrostLayer key={key} source={screen} panel={PANEL} dimmed corners={{}} />;
const picture = (uri: string) => ({ uri, width: 390, height: 844, cols: 1, rows: 1, pixels: new Uint8Array([0, 0, 0, 255]) });
const FIRST = 'data:image/png;base64,AAAA';
const NEXT = 'data:image/png;base64,BBBB';
/** A capture as Skia hands it over: a native image, which its reader releases. */
const shotOf = (uri: string) => ({ uri, dispose: jest.fn() });

describe('the kept picture of the screen', () => {
  let arrive: Array<(shot: object) => void>;
  beforeEach(() => {
    arrive = [];
    mockCapture.mockReset().mockImplementation(() => new Promise((ok) => { arrive.push(ok); }));
    mockMakeFrost.mockReset().mockImplementation((_skia: unknown, shot: { uri: string }) => picture(shot.uri));
  });
  const drawn = (m: ReturnType<typeof mount>) => m.root.findAll((n) => n.props?.testID === 'glass.frost.picture' && typeof n.type === 'string').map((n) => n.props.source.uri);

  it('a picture that arrives after the overlay closed is dropped, and released', async () => {
    const late = shotOf(FIRST);
    const m = mount(layer('a'));
    rerender(m, <></>);
    await act(async () => { arrive[0](late); });
    expect(late.dispose).toHaveBeenCalledTimes(1);
    expect(mockMakeFrost).not.toHaveBeenCalled();
    expect(drawn(m)).toEqual([]);
  });

  it('the next overlay never shows the one before: it starts with none and takes its own', async () => {
    const m = mount(layer('a'));
    const [first, next] = [shotOf(FIRST), shotOf(NEXT)];
    await act(async () => { arrive[0](first); });
    expect(drawn(m)).toEqual([FIRST]);
    rerender(m, layer('b'));
    expect(drawn(m)).toEqual([]);
    await act(async () => { arrive[1](next); });
    expect(drawn(m)).toEqual([NEXT]);
    expect([first.dispose, next.dispose].map((d) => d.mock.calls.length)).toEqual([1, 1]);
  });
});
