// Between one account's store and the next there is one commit with neither (cost audit, RA-7): it holds the app's ground, so the
// window behind the app never shows through.
import React from 'react';
import * as RN from 'react-native';
import type ReactTestRenderer from 'react-test-renderer';
import { rgbaString } from '../../design/pg/color/colour';
import { PEBBLE } from '../../design/pg/tokens/pebble.generated';
import { ConsentClient } from '../../state/v3/consentClient';
import { FakePlayer } from '../../state/v3/__tests__/__fixtures__/fakePlayer';
import { FakeServer } from '../../state/v3/__tests__/__fixtures__/fakeServer';
import { LearnedApi } from '../../net/learnedApi';
import { MomentsApi } from '../../net/momentsApi';
import { OfferClient } from '../../net/offerClient';
import { PlanApi, SetClient } from '../../net/setClient';
import { act, render } from '../ui/__tests__/__fixtures__/rt';
import { PebbleApp } from '../PebbleApp';

// jest-preset installs useColorScheme as a shared jest.fn: it is put back by hand.
const scheme = RN.useColorScheme as unknown as jest.Mock;
afterEach(() => { scheme.mockReturnValue('light'); });

it.each([['light', 'day'], ['dark', 'night']] as const)('%s: the first commit after an account change holds a view in the ground colour, and nothing of either account', async (face, theme) => {
  scheme.mockReturnValue(face);
  const srv = new FakeServer();
  let key = '1:u';
  const listeners = new Set<() => void>();
  const source = { key: () => key, subscribe: (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; } };
  let r: ReactTestRenderer.ReactTestRenderer | null = null;
  let between: ReactTestRenderer.ReactTestRendererJSON | ReactTestRenderer.ReactTestRendererJSON[] | null = null;
  // The next account's services are made right after that commit: what is on the screen then is what it drew.
  const makeServices = () => {
    if (r) between = r.toJSON();
    return {
      set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
      moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'd'),
      player: new FakePlayer(),
    };
  };
  r = await render(<PebbleApp makeServices={makeServices} fallback={<RN.Text>v2</RN.Text>} signedIn={source} />);
  key = '2:u';
  await act(() => { for (const l of [...listeners]) l(); });
  const view = between as unknown as ReactTestRenderer.ReactTestRendererJSON;
  expect(view.props.testID).toBe('app-between');
  expect(view.children).toBeNull();
  expect(RN.StyleSheet.flatten(view.props.style).backgroundColor).toBe(rgbaString(PEBBLE.themes[theme].ground));
});
