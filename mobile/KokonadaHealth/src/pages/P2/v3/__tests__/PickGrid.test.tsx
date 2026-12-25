// P2 the list sheet's grid (prototype pick :659-:663, .pickg): sixteen glass tiles in four rows of four, the most energy on top
// and the most pleasant at the right whatever the language (the board's own axes); each a 16 dp dot in its mood's colours over
// its name, at least 56 high, corner 16, on the glass's 1 dp edge; the chosen ones ringed 2 dp in the text colour. "↑ יותר אנרגיה" stands over the grid;
// "נעים", "↓ פחות אנרגיה" and "לא נעים" under it.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PickSheet } from '../BoardSheets';

const tiles = (root: any) => root.findAll((n: any) => typeof n.type === 'string' && typeof n.props.testID === 'string' && /^pick-tile\.\w+$/.test(n.props.testID));
const rows = (root: any) => root.findAll((n: any) => typeof n.type === 'string' && typeof n.props.testID === 'string' && /^pick-row\.\d$/.test(n.props.testID));

describe('the list sheet\'s grid', () => {
  it('four rows of four, energy on top, pleasant at the right, in the board\'s physical order', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'pick' });
    const r = await h.mount(<PickSheet />);
    const rs = rows(r.root);
    expect(rs).toHaveLength(4);
    const grid = r.root.findAll((n: any) => typeof n.type === 'string' && n.props.testID === 'pick-grid')[0];
    expect(StyleSheet.flatten(grid.props.style).direction).toBe('ltr');
    const ids = rs.map((row: any) => tiles(row).map((t: any) => t.props.testID.replace('pick-tile.', '')));
    expect(ids).toEqual([
      ['stress', 'alertness', 'energy', 'excitement'],
      ['tension', 'restlessness', 'focus', 'joy'],
      ['sadness', 'indifference', 'contentment', 'ease'],
      expect.any(Array),
    ]);
    expect(ids[3]).toHaveLength(4);
    const all = texts(r.root);
    for (const line of ['↑ יותר אנרגיה', 'נעים', '↓ פחות אנרגיה', 'לא נעים']) expect(all).toContain(line);
  });
  it('each tile: a coloured dot over the name, 56 high at least, corner 16; a press chooses and rings it', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'pick' });
    const r = await h.mount(<PickSheet />);
    const dots = r.root.findAll((n: any) => typeof n.type === 'string' && n.props.testID === 'pick-dot.joy');
    expect(dots).toHaveLength(1);
    const dot = StyleSheet.flatten(dots[0].props.style);
    expect({ w: dot.width, h: dot.height }).toEqual({ w: 16, h: 16 });
    expect(String(dot.experimental_backgroundImage)).toMatch(/^radial-gradient\(circle at 30% 30%, /);
    const face = StyleSheet.flatten(r.root.findAll((n: any) => typeof n.type === 'string' && n.props.testID === 'pick-face.joy')[0].props.style);
    expect(face.minHeight).toBeGreaterThanOrEqual(56);
    expect(face.borderRadius).toBe(16);
    // Unchosen, the tile wears the glass's own 1 dp edge (.gs); chosen, the 2 dp ring in the text colour.
    expect(face.borderWidth).toBe(1);
    const joy = tiles(r.root).filter((t: any) => t.props.testID === 'pick-tile.joy')[0];
    expect(joy.props.accessibilityState?.selected).toBe(false);
    const press = r.root.findAll((n: any) => n.props.testID === 'pick-tile.joy' && typeof n.props.onPress === 'function')[0];
    await act(() => press.props.onPress());
    expect(h.s().taps.length).toBe(1);
    const after = tiles(r.root).filter((t: any) => t.props.testID === 'pick-tile.joy')[0];
    expect(after.props.accessibilityState?.selected).toBe(true);
    const ringed = StyleSheet.flatten(r.root.findAll((n: any) => typeof n.type === 'string' && n.props.testID === 'pick-face.joy')[0].props.style);
    expect(ringed.borderWidth).toBe(2);
  });
});
