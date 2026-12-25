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
    expect(tx).toContain('נפתח את Spotify ונתחיל שוב. הנקודות שסימנת שמורות.'); // A3: the button wakes it
    expect(tx).not.toContain('לא הצלחנו לבנות סט חדש עכשיו.');
    expect(tx).toContain('לנסות שוב');
  });

  it('MB-479: "OPEN SPOTIFY" wakes Spotify and plays the set; the Play listing only when Spotify is not installed', async () => {
    const h = await harness();
    h.player.link = 'needs_sign_in';
    h.s().tapPlate({ x: 0.3, y: -0.4 });
    await h.s().makeSet();
    await flush();
    const r = await h.mount(<GenesisScreen />);
    await press(r.root, 'OPEN SPOTIFY');
    await flush();
    expect(h.s().set.phase).toBe('playing');
    expect(h.device.sp.opened).toEqual([]);
    const h2 = await harness({ installed: false });
    h2.player.link = 'not_installed';
    h2.s().tapPlate({ x: 0.3, y: -0.4 });
    await h2.s().makeSet();
    await flush();
    const r2 = await h2.mount(<GenesisScreen />);
    await press(r2.root, 'OPEN SPOTIFY');
    expect(h2.device.sp.opened).toEqual(['app']);
  });

  it('A1: while Spotify wakes, a live line says so', async () => {
    const h = await harness();
    h.player.link = 'needs_sign_in';
    h.s().tapPlate({ x: 0.3, y: -0.4 });
    await h.s().makeSet();
    await flush();
    let open!: () => void;
    h.player.connectGate = new Promise<void>((r) => { open = r; });
    const r = await h.mount(<GenesisScreen />);
    // The press's own action, outside act (an act left open across the next one would break the renderer).
    const pressed = h.s().spotifyWake();
    await flush();
    expect(texts(r.root)).toContain('פותחים את Spotify…');
    open();
    await pressed;
    await flush();
    expect(texts(r.root)).not.toContain('פותחים את Spotify…');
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
