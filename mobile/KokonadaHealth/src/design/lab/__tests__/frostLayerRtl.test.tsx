// The frosted picture lies over the very part of the screen it shows, in both languages. React Native swaps left and right under a
// right-to-left root, so behind a panel that does not stand in the centre the picture lay off to one side in Hebrew. It stands in the
// lab's tests for the lab's Yoga model, which lays a tree out by Android's own rules.
import { act } from 'react-test-renderer';
import React from 'react';
import { mount, byTestId } from '../../pg/__tests__/__fixtures__/render';
import { frameOf, layoutRules } from './__fixtures__/yogaRtl';
import { BORDER_DP } from '../../pg/components/metrics';
import { FrostLayer } from '../../pg/glass/FrostLayer';

const mockMakeFrost = jest.fn();
jest.mock('@shopify/react-native-skia', () => ({ ...require('../../pg/__tests__/__fixtures__/skiaMock').skiaMock(), makeImageFromView: async () => ({ dispose: () => undefined }) }));
jest.mock('../../pg/glass/frost', () => ({ ...jest.requireActual('../../pg/glass/frost'), makeFrost: (...args: unknown[]) => mockMakeFrost(...args) }));

const SCREEN = { width: 390, height: 844 };
/** Off centre: 20 from the left edge, 170 from the right one. */
const PANEL = { x: 20, y: 500, width: 200, height: 120 };
/** Where the panel lays its children: inside its border. */
const INSIDE = { x: PANEL.x + BORDER_DP, y: PANEL.y + BORDER_DP, width: PANEL.width - 2 * BORDER_DP, height: PANEL.height - 2 * BORDER_DP };

it.each([['Hebrew', true], ['English', false]])('%s: the picture lies exactly over the screen, behind a panel off centre', async (_name, isRTL) => {
  mockMakeFrost.mockReturnValue({ uri: 'data:image/png;base64,AAAA', ...SCREEN, cols: 1, rows: 1, pixels: new Uint8Array([0, 0, 0, 255]) });
  const m = mount(<FrostLayer source={{ name: 'screen' } as never} panel={PANEL} dimmed corners={{}} />);
  await act(async () => { await Promise.resolve(); });
  const rules = layoutRules({ isRTL, doLeftAndRightSwapInRTL: true });
  const frame = (id: string) => frameOf(byTestId(m.root, id), INSIDE, rules);
  expect(frame('glass.frost.picture')).toEqual({ x: 0, y: 0, ...SCREEN });
  expect(frame('glass.frost.fill')).toEqual(INSIDE);
});
