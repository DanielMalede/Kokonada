// Body as the archive (T-4): the first read's skeleton comes with the page, and the reading that takes its place plays the
// prototype's entrance (L87 .enter); a reading already held comes in with the page, and a refresh over it plays nothing.
// The head is placed by measure (the pebble's space), so it only fades: nothing in it rises.
import React from 'react';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { drawn, entranceOf, nativeView } from '../../../../app/ui/__tests__/__fixtures__/entrance';
import { BodyScreen } from '../BodyScreen';

const reading = () => ({ body: { bodyState: 'steady' as const, estimate: true as const, source: 'ble_strap' as const, sampleAt: new Date().toISOString() }, restingHr: null });

describe('body: a first read and a held reading', () => {
  it('the skeleton comes with the page; the reading that takes its place plays the entrance, the head by a fade alone', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = reading();
    // The fake server answers within the mount: the read waits here, so the skeleton's own frame can be seen.
    let answer!: () => void;
    const gate = new Promise<void>((resolve) => { answer = resolve; });
    const real = h.srv.http.request;
    h.srv.http.request = (async (...args: Parameters<typeof real>) => {
      if (args[1] === '/api/pulse/state') await gate;
      return real(...args);
    }) as typeof real;
    h.s().go('body');
    const r = await h.mount(<BodyScreen />);
    const page = entranceOf(drawn(r.root, 'body-title-row')[0]);
    expect(drawn(r.root, 'body-loading').length).toBeGreaterThan(0);
    expect(entranceOf(drawn(r.root, 'body-loading')[0]) === page).toBe(true);
    await act(() => answer());
    await flush();
    expect(drawn(r.root, 'body-loading')).toHaveLength(0);
    const block = entranceOf(drawn(r.root, 'body-reading')[0]);
    expect(block === page).toBe(false);
    expect(block.props.joins).toBe(false);
    const head = entranceOf(drawn(r.root, 'pebble-word')[0]);
    expect(head === page).toBe(false);
    expect(head.props.joins).toBe(false);
    expect(head.props.riseDp ?? 0).toBe(0);
  });

  it('a held reading comes in with the page, and a refresh over it mounts nothing anew', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = reading();
    await act(() => h.s().refreshPulse());
    const r = await h.mount(<BodyScreen />);
    await flush();
    expect(drawn(r.root, 'body-loading')).toHaveLength(0);
    expect(entranceOf(drawn(r.root, 'body-reading')[0]).props.joins).toBe(true);
    expect(entranceOf(drawn(r.root, 'pebble-word')[0]).props.joins).toBe(true);
    const before = nativeView(drawn(r.root, 'body-reading')[0]);
    await act(() => h.s().refreshPulse());
    await flush();
    expect(nativeView(drawn(r.root, 'body-reading')[0]) === before).toBe(true);
  });
});
