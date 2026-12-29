// RA-B33, RA-B34, RA-B36: after a start Spotify refused, the app asks Spotify for nothing on its own. A second silent connect would start a Spotify the
// person had closed, hold a pressed "OPEN SPOTIFY" behind it, and move the buttons after the screen was shown.
export {};

import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';

it('shadow · a failed start opens no link by itself', async () => {
  const h = await harness();
  h.player.refuse = true;
  h.s().tapPlate({ x: 0.3, y: -0.4 });
  await h.s().makeSet();
  await flush();
  expect(h.s().set.phase).toBe('failed');
  expect(h.player.connects).toEqual([]);
});
