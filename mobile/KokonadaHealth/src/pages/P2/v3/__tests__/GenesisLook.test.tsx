// P2 genesis, its look and motion (UI-711, prototype:405 and :534): the pebble behind swells while the set is being made and is
// let go by a failure; three dots under the line, one more lit at each step; the failure's actions stand in pairs.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act } from 'react-test-renderer';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { inkSignals } from '../../../../design/pg/ink/inkSignals';
import { GenesisScreen } from '../GenesisScreen';

/** The prototype's own numbers (:534), pinned here on their own: the dot is 7 round, the failure's pairs 10 apart. */
const PROTO = { dot: 7, pairGap: 10 } as const;

const mockEntered = jest.fn();
jest.mock('../../../../design/pg/motion/Enter', () => {
  const real = jest.requireActual('../../../../design/pg/motion/Enter');
  const R = require('react');
  return { ...real, EnterView: (props: { testID?: string }) => { R.useEffect(() => { mockEntered(props.testID); }, []); return R.createElement(real.EnterView, props); } };
});

type Node = { type: unknown; props: Record<string, unknown>; findAll(f: (n: Node) => boolean): Node[] };
const byId = (root: unknown, id: string) => (root as Node).findAll((n) => n.props.testID === id && typeof n.type === 'string');

beforeEach(() => inkSignals.reset());

describe('P2 genesis: the look', () => {
  it('while it builds the ink runs the genesis, and the first dot of three is lit', async () => {
    const h = await harness();
    const r = await h.mount(<GenesisScreen />);
    expect(inkSignals.read().genesis).toBeGreaterThan(0);
    expect(byId(r.root, 'genesis-dot-lit')).toHaveLength(1);
    expect(byId(r.root, 'genesis-dot')).toHaveLength(2);
    expect(StyleSheet.flatten(byId(r.root, 'genesis-dot')[0].props.style as never)).toMatchObject({ width: PROTO.dot, height: PROTO.dot, borderRadius: PROTO.dot / 2 });
    act(() => r.unmount());
    expect(inkSignals.read().genesis).toBe(0);
  });

  it('a failure lets the pebble go, and its actions stand in pairs 10 dp apart', async () => {
    const h = await harness();
    h.player.refuse = true;
    h.s().tapPlate({ x: 0.3, y: -0.4 });
    await h.s().makeSet();
    await flush();
    const r = await h.mount(<GenesisScreen />);
    expect(h.s().set.phase).toBe('failed');
    expect(inkSignals.read().genesis).toBe(0);
    expect(StyleSheet.flatten(byId(r.root, 'genesis-actions')[0].props.style as never)).toMatchObject({ gap: PROTO.pairGap });
    expect(byId(r.root, 'primary')).toHaveLength(1);
  });

  it('the failure enters as a new screen, once (prototype:534 .enter)', async () => {
    const h = await harness();
    mockEntered.mockClear();
    h.player.refuse = true;
    h.s().tapPlate({ x: 0.3, y: -0.4 });
    await h.mount(<GenesisScreen />);
    expect(mockEntered.mock.calls).toEqual([['genesis']]);
    await act(async () => { await h.s().makeSet(); await flush(); });
    expect(h.s().set.phase).toBe('failed');
    expect(mockEntered.mock.calls.filter(([id]) => id === 'genesis-failed')).toHaveLength(1);
  });
});
