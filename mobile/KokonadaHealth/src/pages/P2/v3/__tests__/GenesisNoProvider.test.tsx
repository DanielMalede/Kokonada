// P2 genesis when Spotify could not start the music (designer must-fix 10, RA-1): its own honest line and an
// "OPEN SPOTIFY" action, never "we couldn't build a new set" (the set was built; Spotify did not play it).
import React from 'react';
import { press, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { GenesisScreen } from '../GenesisScreen';

describe('P2 genesis — no_provider', () => {
  it('says Spotify did not start, offers to open Spotify, and keeps the retry', async () => {
    const h = await harness();
    h.player.refuse = true;
    h.s().tapPlate({ x: 0.3, y: -0.4 });
    await h.s().makeSet();
    await flush();
    const r = await h.mount(<GenesisScreen />);
    const tx = texts(r.root);
    expect(tx).toContain('Spotify לא התחילה לנגן.');
    expect(tx).toContain('אפשר לפתוח את Spotify במכשיר הזה ולנסות שוב. הנקודות שסימנת שמורות.');
    expect(tx).not.toContain('לא הצלחנו לבנות סט חדש עכשיו.');
    await press(r.root, 'OPEN SPOTIFY');
    expect(h.device.sp.opened).toEqual(['app']);
    expect(tx).toContain('לנסות שוב');
  });

  it('English from the same catalog', async () => {
    const h = await harness();
    h.s().setLang('en');
    h.player.refuse = true;
    h.s().tapPlate({ x: 0.3, y: -0.4 });
    await h.s().makeSet();
    await flush();
    const r = await h.mount(<GenesisScreen />);
    expect(texts(r.root)).toContain("Spotify didn't start playing.");
  });
});
