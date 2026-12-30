// "What played" changes state in place. Android keeps a view's label when React hands it the next state's children, so the
// ready list went on saying "the songs' names are loading" to TalkBack (seen on the phone): each state is its own view.
import React, { useState } from 'react';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { drawn, nativeView } from '../../../../app/ui/__tests__/__fixtures__/entrance';
import { NO_MOMENT_TITLES, type MomentTitlesView } from '../../../../state/v3/appStore';
import { PlayedListView } from '../PlayedList';

const of = (state: MomentTitlesView['state']): MomentTitlesView => ({ ...NO_MOMENT_TITLES, momentId: 'm1', state });

describe('the played list: each state is its own view', () => {
  it.each(['ready', 'failed'] as const)('%s does not take over the loading view, nor the loading view it', async (state) => {
    const h = await harness();
    let set!: (v: MomentTitlesView) => void;
    function Swap() {
      const [view, setView] = useState(of('loading'));
      set = setView;
      return <PlayedListView view={view} variant="tile" onOpen={() => undefined} onRetry={() => undefined} onOpenSpotify={() => undefined} />;
    }
    const r = await h.mount(<Swap />);
    const loading = nativeView(drawn(r.root, 'played-loading')[0]);
    await act(() => set(of(state)));
    const next = nativeView(drawn(r.root, `played-${state}`)[0]);
    expect(next === loading).toBe(false);
    await act(() => set(of('loading')));
    expect(nativeView(drawn(r.root, 'played-loading')[0]) === next).toBe(false);
  });
});
