// MB-891: the set was built and Spotify did not play it because the phone's Spotify needs a sign-in. "Try again" cannot do that (it connects without
// showing anything), so the button that can is the primary one; nothing opens until it is pressed.
import React from 'react';
import { button, press, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { GenesisScreen } from '../GenesisScreen';

async function failedWith(over: (h: Awaited<ReturnType<typeof harness>>) => void) {
  const h = await harness();
  over(h);
  h.s().tapPlate({ x: 0.3, y: -0.4 });
  await h.s().makeSet();
  await flush();
  const r = await h.mount(<GenesisScreen />);
  await flush();
  return { h, r };
}

it('a phone whose Spotify needs a sign-in: "OPEN SPOTIFY" is the primary, "try again" stays beside it, and nothing has opened by itself', async () => {
  const { h, r } = await failedWith((x) => { x.player.link = 'needs_sign_in'; });
  expect(button(r.root, 'OPEN SPOTIFY').props.testID).toBe('primary');
  expect(button(r.root, 'לנסות שוב').props.testID).not.toBe('primary');
  expect(texts(r.root)).toContain('נפתח את Spotify ונתחיל שוב. הנקודות שסימנת שמורות.');
  expect(h.player.connects.filter((pressed) => pressed)).toEqual([]);
});

it('one press signs in, builds the set again and plays it', async () => {
  const { h, r } = await failedWith((x) => { x.player.link = 'needs_sign_in'; });
  await press(r.root, 'OPEN SPOTIFY');
  await flush();
  expect(h.s().set.phase).toBe('playing');
  expect(h.player.connects.filter((pressed) => pressed)).toHaveLength(1);
});

it('a refusal that is not about the sign-in keeps "try again" as the primary', async () => {
  const { r } = await failedWith((x) => { x.player.refuse = true; });
  expect(button(r.root, 'לנסות שוב').props.testID).toBe('primary');
  expect(button(r.root, 'OPEN SPOTIFY').props.testID).not.toBe('primary');
});

it('the failure screen has its primary button from the first time it is drawn: the sign-in is known in the same step as the failure', async () => {
  const h = await harness();
  h.player.link = 'needs_sign_in';
  const atFailure: boolean[] = [];
  h.store.subscribe((s) => { if (s.set.phase === 'failed') atFailure.push(s.spotifySignIn === s.set.setId); });
  h.s().tapPlate({ x: 0.3, y: -0.4 });
  await h.s().makeSet();
  await flush();
  expect(atFailure.length).toBeGreaterThan(0);
  expect(atFailure[0]).toBe(true);
});
