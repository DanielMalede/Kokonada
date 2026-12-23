// The board on the Pebble & Glass surface (designer review of #378, must-fix 3 and 8): the board's physical sides stay
// physical in Hebrew (the plate and the rim-label row are laid out left to right: a right tap means pleasant), the plate is
// the pebble's size within the contract's 220..236, and the one primary button is pinned outside the scroll, above the tab
// bar, so it shows the moment the first tap makes it appear.
import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { act, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SessionScreen, plateSizeFor } from '../SessionScreen';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');

describe('P2 board layout', () => {
  it('the plate and the rim labels are left to right in Hebrew', async () => {
    const h = await harness();
    const r = await h.mount(<SessionScreen />);
    expect(StyleSheet.flatten(byTestId(r.root, 'plate')[0].props.style).direction).toBe('ltr');
    expect(StyleSheet.flatten(host(r.root, 'rim-row')[0].props.style).direction).toBe('ltr');
  });

  it('the plate is the pebble\'s size, never under 220 nor over 236', () => {
    expect(plateSizeFor(124)).toBe(236);
    expect(plateSizeFor(110)).toBe(220);
    expect(plateSizeFor(114)).toBe(228);
  });

  it('the primary button is pinned in its own holder over the tab bar after the first tap, and nothing scrolls', async () => {
    const h = await harness();
    const r = await h.mount(<SessionScreen />);
    expect(host(r.root, 'screen-footer')).toHaveLength(0);
    await act(() => h.s().tapPlate({ x: 0.3, y: 0.2 }));
    const footer = host(r.root, 'screen-footer');
    expect(footer).toHaveLength(1);
    expect(StyleSheet.flatten(footer[0].props.style).position).toBe('absolute');
    expect(byTestId(footer[0], 'primary')).toHaveLength(1);
    expect(r.root.findAllByType(ScrollView)).toHaveLength(0);
  });
});

describe('the next set\'s plan sheet (must-fix 2)', () => {
  it('"לשמור לסט הבא" sits outside the scrolling body, so it is reachable at any text size', async () => {
    const { SetPlanSheet } = require('../BoardSheets');
    const h = await harness();
    h.s().openSheet({ kind: 'setplan' });
    const r = await h.mount(<SetPlanSheet />);
    const actions = host(r.root, 'sheet-actions');
    expect(actions).toHaveLength(1);
    expect(actions[0].findAll((n: any) => n.props.accessibilityLabel === 'לשמור לסט הבא').length).toBeGreaterThanOrEqual(1);
    expect(r.root.findByType(ScrollView).findAll((n: any) => n.props.accessibilityLabel === 'לשמור לסט הבא')).toHaveLength(0);
  });
});
