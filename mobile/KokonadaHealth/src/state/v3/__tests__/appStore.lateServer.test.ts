// P3, P4: a start whose reads the server did not answer is finished when it answers; the withdrawal of an older consent never
// touches a newer one; an old store never writes over the next one's queue; the mark of a set left playing is not lost.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { createAppStore } from '../appStore';
import { owedKey, pendingKey, setKey } from '../accountKeys';

const tick = async (n = 10) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };

/** A set the last run of the app left playing, on the server and marked on the phone. */
async function leftPlaying(srv: FakeServer, local: FakeLocal) {
  const a = await accountHarness({ srv, local, signedIn: true });
  a.s().tapPlate({ x: 0.2, y: 0.3 });
  await a.s().makeSet(); await tick();
  const setId = a.s().set.setId!;
  a.s().dispose();
  return setId;
}

describe('P3: the start the server did not answer', () => {
  async function dark(opts: { online: boolean }) {
    const srv = new FakeServer({ hrOffers: true });
    srv.consent.grantId = 'g0';
    const local = new FakeLocal();
    const setId = await leftPlaying(srv, local);
    const device = new FakeDevice();
    device.statusFails = true;
    srv.online = false;
    const h = await accountHarness({ srv, local, device, signedIn: true, boot: false });
    if (!opts.online) h.store.setState({ online: false });
    await h.s().boot(); await tick();
    expect([h.s().grantId, h.s().features.hrOffers, h.s().device.spotify, h.s().orphanSet, h.s().nextPlan]).toEqual([null, false, 'unknown', null, null]);
    srv.online = true;
    device.statusFails = false;
    return { ...h, srv, device, setId };
  }

  it.each([true, false])('every read failed (the phone %s): once connected, the consent, the features, Spotify and the set left playing are the server\'s', async (online) => {
    const h = await dark({ online });
    if (!online) h.s().setOnline(true);
    h.srv.push('connect' as never, undefined); await tick();
    expect([h.s().grantId, h.s().features.hrOffers, h.s().device.spotify, h.s().orphanSet, h.s().nextPlan?.planVersion, h.s().serverDown])
      .toEqual(['g0', true, 'connected', h.setId, h.srv.nextPlan.planVersion, false]);
    const reads = h.srv.log.length;
    h.srv.push('connect' as never, undefined); await tick();
    expect(h.srv.log.slice(reads).map((l) => l.event).filter((e) => /consent|features/.test(e))).toEqual([]); // asked again only while missing
  });

  it('a consent given while the late answer was out is not undone by it', async () => {
    const h = await dark({ online: true });
    const status = h.svc.consent.status.bind(h.svc.consent);
    let release!: () => void;
    h.svc.consent.status = async () => { const r = await status(); await new Promise<void>((d) => { release = d; }); return r; };
    h.srv.push('connect' as never, undefined); await tick();
    h.s().setGrant('g-new');
    release(); await tick();
    expect(h.s().grantId).toBe('g-new');
  });

  it('a Spotify status that could not be read keeps the one that was known', async () => {
    const device = new FakeDevice();
    const h = await accountHarness({ device, signedIn: true }); await tick();
    expect(h.s().device.spotify).toBe('connected');
    device.statusFails = true;
    await h.s().loadDevice();
    expect(h.s().device.spotify).toBe('connected');
  });
});

describe('P4: the withdrawal of an older consent', () => {
  async function owedG1() {
    const srv = new FakeServer();
    srv.consent.grantId = 'g-old'; // not 'g1': the fake names its first new grant 'g1', and the two would be one id
    const device = new FakeDevice();
    device.hc.granted = 'all';
    const local = new FakeLocal();
    const h = await accountHarness({ srv, device, local, signedIn: true, boot: false });
    let stops = 0;
    const store = createAppStore({
      ...h.svc, stopHealth: async () => { stops += 1; },
      grantConsent: async () => { const r = await srv.http.request<{ grantId: string }>('POST', '/api/consent', {}); return r.ok ? r.data.grantId : null; },
    });
    const s = () => store.getState();
    await s().boot(); await tick();
    srv.withdrawFails = { status: 503, code: 'UNAVAILABLE' };
    expect(await s().withdrawConsent()).toBe('pending');
    return { ...h, srv, device, local, s, stops: () => stops };
  }

  it('its echo leaves the newer consent, the health lane and Health Connect alone', async () => {
    const h = await owedG1();
    h.srv.withdrawFails = null;
    expect(await h.s().giveConsent()).toBe('ok');
    const g2 = h.s().grantId;
    expect(g2).toBeTruthy();
    expect(g2).not.toBe('g-old');
    const before = [h.stops(), h.device.hc.disconnected];
    h.srv.push('consent_withdrawn', { v: 3, grantId: 'g-old', at: 'x' }); await tick();
    expect([h.s().grantId, h.s().sheet, h.stops(), h.device.hc.disconnected]).toEqual([g2, null, ...before]);
    h.srv.push('consent_withdrawn', { v: 3, grantId: g2, at: 'x' }); await tick();
    expect(h.s().grantId).toBeNull(); // the current one's still counts
  });

  it.each(['the owed grant is still the server\'s', 'another phone gave a newer consent first'])('the server\'s own echo of the retried withdrawal, late: %s', async (which) => {
    const h = await owedG1();
    if (which.startsWith('another')) h.srv.consent.grantId = 'g-other';
    h.srv.withdrawFails = null;
    h.srv.heldEchoes = [];
    expect(await h.s().giveConsent()).toBe('ok');
    const g2 = h.s().grantId;
    expect([g2, h.srv.heldEchoes.length]).toEqual([h.srv.consent.grantId, 1]);
    const before = [h.stops(), h.device.hc.disconnected];
    h.srv.heldEchoes.forEach((send) => send()); await tick();
    expect([h.s().grantId, h.s().sheet, h.stops(), h.device.hc.disconnected]).toEqual([g2, null, ...before]);
  });

  it('a new consent is sent only after the owed withdrawal; while that is refused there is no new consent', async () => {
    const h = await owedG1();
    const posts = () => h.srv.log.map((l) => l.event).filter((e) => e.startsWith('POST /api/consent'));
    expect(await h.s().giveConsent()).toBe('error');
    expect([h.s().grantId, h.s().withdrawPending, h.s().toast?.key, posts().includes('POST /api/consent')]).toEqual([null, 'g-old', 'connect.afterWd', false]);
    h.srv.withdrawFails = null;
    expect(await h.s().giveConsent()).toBe('ok');
    expect(posts().slice(-2)).toEqual(['POST /api/consent/withdraw', 'POST /api/consent']);
    expect([h.s().withdrawPending, h.local.getItem(owedKey('u1'))]).toEqual([null, null]);
  });
});

it('a store that was let go while a note was on its way does not write over the next store\'s queue', async () => {
  const srv = new FakeServer();
  const local = new FakeLocal();
  const h = await accountHarness({ srv, local, signedIn: true });
  h.s().setServerDown(true);
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().saveMoment();
  const save = h.svc.moments.saveNote.bind(h.svc.moments);
  let release!: () => void;
  h.svc.moments.saveNote = async (m) => { const r = await save(m); await new Promise<void>((d) => { release = d; }); return r; };
  h.s().setServerDown(false); await tick();
  h.s().dispose();
  local.setItem(pendingKey('u1'), 'the next store\'s queue');
  release(); await tick();
  expect(local.getItem(pendingKey('u1'))).toBe('the next store\'s queue');
});

it('SET_ALREADY_PLAYING when the music starts: the mark of the set that really plays is kept, and it can be ended', async () => {
  const srv = new FakeServer();
  const local = new FakeLocal();
  const h = await accountHarness({ srv, local, signedIn: true });
  srv.sets.set('other', { status: 'pending', from: 'next', plan: {} as never, reqId: 1, momentId: 'mo', cum: 0, trackIndex: 0, shown: [], answered: new Map(), pendingOffer: null, pendingD: null, unapplied: new Set(), taps: [] });
  local.setItem(setKey('u1'), 'other');
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  const build = h.s().makeSet();
  await Promise.resolve();
  srv.sets.get('other')!.status = 'playing';
  await build; await tick();
  expect([h.s().set.phase, h.s().orphanSet, local.getItem(setKey('u1'))]).toEqual(['failed', 'other', 'other']);
});

describe('what waits for the server', () => {
  const playing = async () => {
    const h = await accountHarness({ signedIn: true });
    h.s().tapPlate({ x: 0.2, y: 0.3 });
    await h.s().makeSet(); await tick();
    expect(h.s().set.phase).toBe('playing');
    return h;
  };

  it('ending a set stops the music at once, before the server answered; the screen keeps the song until then', async () => {
    const h = await playing();
    let release!: () => void;
    h.srv.holdAck.set('set_end', new Promise<void>((r) => { release = r; }));
    const end = h.s().endSet('user_stopped'); await tick();
    expect([h.player.playing, h.player.uris, h.s().player.playing, h.s().player.index, h.s().set.phase]).toEqual([false, [], false, 0, 'playing']);
    expect(h.srv.log.some((l) => l.event === 'set_playback')).toBe(false); // the end is not an outside pause
    release(); await end;
    expect([h.s().set.phase, h.s().player.index]).toEqual(['ended', -1]);
  });

  it('a refused playback report is heard (S-18): the server\'s own state of the set decides', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const h = await playing();
    h.srv.push('wire_error' as never, { v: 3, event: 'set_playback', code: 'BAD_PAYLOAD' }); await tick();
    expect(h.s().set.phase).toBe('playing');
    h.srv.sets.get(h.s().set.setId!)!.status = 'ended';
    h.srv.push('wire_error' as never, { v: 3, event: 'set_playback', code: 'SET_NOT_PLAYING' }); await tick();
    expect([h.s().set.phase, h.player.playing]).toEqual(['ended', false]);
    expect(warn.mock.calls).toEqual([['[koko] refused', 'set_playback', 'BAD_PAYLOAD'], ['[koko] refused', 'set_playback', 'SET_NOT_PLAYING']]);
    warn.mockRestore();
  });
});
