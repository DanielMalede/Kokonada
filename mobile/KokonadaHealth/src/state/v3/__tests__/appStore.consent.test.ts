// Consent, body data and the heart-rate offers through the app store, against the stateful fake server:
// DEC-207 (body before a tap: colour and estimate only), DEC-210 (offers behind the server flag, counted only
// when shown, at most 2), DEC-214 (withdrawal erases hr rows and keeps the user's), DEC-213 (learned rows and
// moment deletion). Prototype: PURGEHR, A.offerok/offerno, A.mdelgo, A.forget, A.lrnresetgo, A.wdnext.
import { FakeServer } from './__fixtures__/fakeServer';
import { FakePlayer } from './__fixtures__/fakePlayer';
import { createAppStore } from '../appStore';
import { SetClient, PlanApi } from '../../../net/setClient';
import { OfferClient } from '../../../net/offerClient';
import { MomentsApi } from '../../../net/momentsApi';
import { LearnedApi } from '../../../net/learnedApi';
import { ConsentClient } from '../consentClient';
import { pebbleFace } from '../pebbleFace';

const flush = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

async function setup(opts: ConstructorParameters<typeof FakeServer>[0] = {}, granted = true) {
  const srv = new FakeServer(opts);
  if (granted) srv.consent.grantId = 'g0';
  const player = new FakePlayer();
  const store = createAppStore({
    set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
    moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'device-1'),
    player,
  });
  await store.getState().boot();
  const s = () => store.getState();
  const toPlaying = async () => { s().tapPlate({ x: 0.3, y: -0.4 }); await s().makeSet(); await flush(); };
  return { srv, player, store, s, toPlaying };
}

const body = (bodyState: 'quiet' | 'active' | null) => ({ v: 3, bodyState, estimate: true, source: 'ble_strap', sampleAt: null });

describe('app store — body data before a tap (DEC-207)', () => {
  it('a body state with consent colours the pebble with an estimate and no emotion word', async () => {
    const { srv, s } = await setup();
    srv.push('body_state', body('quiet'));
    expect(s().bodyState).toBe('quiet');
    expect(pebbleFace({ taps: s().taps, bodyState: s().bodyState, afterMode: false })).toMatchObject({ kind: 'body', estimate: true });
    s().tapPlate({ x: 0.5, y: 0.5 });
    expect(pebbleFace({ taps: s().taps, bodyState: s().bodyState, afterMode: false }).kind).toBe('mood');
  });

  it('without a current grant a body state is ignored', async () => {
    const { srv, s } = await setup({}, false);
    srv.push('body_state', body('active'));
    expect(s().bodyState).toBeNull();
  });
});

describe('app store — heart-rate offers (DEC-210)', () => {
  it('flag off: a candidate never reaches the screen', async () => {
    const env = await setup({ hrOffers: false });
    await env.toPlaying();
    env.srv.issueOffer(env.s().set.setId!, 'softer');
    expect(env.s().set.offer).toBeNull();
  });

  it('flag on, no consent: no offer either', async () => {
    const env = await setup({ hrOffers: true }, false);
    await env.toPlaying();
    env.srv.issueOffer(env.s().set.setId!, 'softer');
    expect(env.s().set.offer).toBeNull();
  });

  it('flag on: shown is counted once; accepting adds an hr shift from the next track', async () => {
    const env = await setup({ hrOffers: true });
    await env.toPlaying();
    const id = env.srv.issueOffer(env.s().set.setId!, 'softer')!;
    expect(env.s().set.offer).toMatchObject({ offerId: id, shown: false });
    await env.s().offerShown();
    await env.s().offerShown();
    expect(env.s().set.offersShown).toBe(1);
    expect(env.srv.log.filter((l) => l.event === 'offer_shown')).toHaveLength(1);
    await env.s().answerOffer(true);
    expect(env.s().set.shifts).toEqual([{ d: -1, src: 'hr', atTrack: 0 }]);
    expect(env.s().toast?.key).toBe('offer.toast.ok');
  });

  it('declining "rise more slowly" blocks a later "softer" offer in the same set', async () => {
    const env = await setup({ hrOffers: true });
    await env.toPlaying();
    env.srv.issueOffer(env.s().set.setId!, 'slower_rise', 'start');
    await env.s().offerShown();
    await env.s().answerOffer(false);
    expect(env.s().toast?.key).toBe('offer.toast.startNo');
    env.srv.issueOffer(env.s().set.setId!, 'softer');
    expect(env.s().set.offer).toBeNull();
  });

  it('a shown offer left unanswered at the boundary is withdrawn and its direction blocked', async () => {
    const env = await setup({ hrOffers: true });
    await env.toPlaying();
    env.srv.issueOffer(env.s().set.setId!, 'livelier');
    await env.s().offerShown();
    env.player.finishTrack();
    await flush();
    expect(env.s().set.offer).toBeNull();
    expect(env.s().set.trail.map((r) => r.kind)).toEqual(['offer_unanswered']);
    env.srv.issueOffer(env.s().set.setId!, 'livelier');
    expect(env.s().set.offer).toBeNull();
  });

  it('a steer withdraws the shown offer', async () => {
    const env = await setup({ hrOffers: true });
    await env.toPlaying();
    env.srv.issueOffer(env.s().set.setId!, 'livelier');
    await env.s().offerShown();
    await env.s().steer(-1);
    await flush();
    expect(env.s().set.offer).toBeNull();
    expect(env.s().set.offersShown).toBe(1);
  });
});

describe('app store — consent withdrawal (DEC-214)', () => {
  it('online: the grant is withdrawn, hr rows and the body state go, the user rows stay', async () => {
    const env = await setup({ hrOffers: true });
    await env.toPlaying();
    env.srv.push('body_state', body('quiet'));
    await env.s().steer(1);
    env.player.finishTrack(); // the steer is "now"; an offer is never made while a steer waits
    await flush();
    env.srv.issueOffer(env.s().set.setId!, 'softer');
    await env.s().offerShown();
    await env.s().answerOffer(true);
    expect(env.s().set.shifts.map((x) => x.src)).toEqual(['user', 'hr']);
    const r = await env.s().withdrawConsent();
    await flush();
    expect(r).toBe('done');
    expect(env.srv.consent.grantId).toBeNull();
    expect(env.s().grantId).toBeNull();
    expect(env.s().bodyState).toBeNull();
    expect(env.s().set.shifts.map((x) => x.src)).toEqual(['user']);
    expect(env.s().set.trail.every((x) => x.src === 'user')).toBe(true);
    expect(env.s().toast?.key).toBe('wd.done');
    const call = env.srv.log.find((l) => l.event === 'POST /api/consent/withdraw')!;
    expect(call.payload.body).toEqual({ purpose: 'health_biometric_processing', grantId: 'g0', clientAt: expect.any(String), deviceId: 'device-1' });
  });

  it('offline: readings stop on the phone at once, the withdrawal waits and is sent when the connection is back', async () => {
    const env = await setup();
    env.srv.push('body_state', body('quiet'));
    env.s().setOnline(false);
    env.srv.online = false;
    const r = await env.s().withdrawConsent();
    expect(r).toBe('pending');
    expect(env.s().grantId).toBeNull();
    expect(env.s().bodyState).toBeNull();
    expect(env.s().withdrawPending).toBe('g0');
    expect(env.s().toast?.key).toBe('wd.offlineDone');
    env.srv.push('body_state', body('active'));
    expect(env.s().bodyState).toBeNull();
    env.srv.online = true;
    env.s().setOnline(true);
    await flush();
    expect(env.s().withdrawPending).toBeNull();
    expect(env.srv.consent.grantId).toBeNull();
  });

  it('an erasure the server reports as pending is never shown as done', async () => {
    const env = await setup();
    env.srv.erasurePending = true;
    const r = await env.s().withdrawConsent();
    expect(r).toBe('erasure_pending');
    expect(env.s().toast?.key).toBe('wd.retryServer');
  });

  it('pending moments upload only after the withdrawal was answered (spec r20)', async () => {
    const env = await setup();
    env.s().setOnline(false);
    env.srv.online = false;
    env.s().tapPlate({ x: 0.2, y: 0.2 });
    await env.s().saveMoment();
    await env.s().withdrawConsent();
    env.srv.online = true;
    env.srv.withdrawFails = { status: 503, code: 'UNAVAILABLE' }; // it was sent, and the server did not take it
    env.s().setOnline(true);
    await flush(6);
    const order = () => env.srv.log.map((l) => l.event).filter((e) => e === 'POST /api/consent/withdraw' || e === 'POST /api/moments');
    expect(order()).toEqual(['POST /api/consent/withdraw']);
    expect([env.s().withdrawPending, env.s().pendingMoments.length]).toEqual(['g0', 1]);
    env.srv.withdrawFails = null;
    await env.s().flushPending();
    expect(order()).toEqual(['POST /api/consent/withdraw', 'POST /api/consent/withdraw', 'POST /api/moments']);
    expect([env.s().withdrawPending, env.s().pendingMoments.length]).toEqual([null, 0]);
  });
});

describe('app store — learned and moment deletion (DEC-213)', () => {
  it('"מה Kokonada למדה": load, forget one row, reset all', async () => {
    const env = await setup();
    env.srv.learned = { facets: [{ facetKey: 'mood:calm', copyKey: 'calm.softer', fromMoments: 3, fromAnswers: 1, fromHeart: false }, { facetKey: 'ctx:walking', copyKey: 'walking.livelier', fromMoments: 2, fromAnswers: 0, fromHeart: false }], resetAt: null };
    await env.s().loadLearned();
    expect(env.s().learned.state).toBe('list');
    expect(env.s().learned.facets.map((f) => f.facetKey)).toEqual(['mood:calm', 'ctx:walking']);
    await env.s().forgetFacet('mood:calm');
    expect(env.s().learned.facets.map((f) => f.facetKey)).toEqual(['ctx:walking']);
    expect(env.s().toast?.key).toBe('learned.forgotten');
    await env.s().resetLearned();
    expect(env.s().learned).toMatchObject({ state: 'empty', facets: [] });
    expect(env.s().toast?.key).toBe('lrnreset.done');
  });

  it('MB-605: a row the server refused to forget is said to be still kept; one whose line dropped is owed and sent again', async () => {
    const env = await setup();
    env.srv.learned = { facets: [{ facetKey: 'mood:calm', copyKey: 'calm.softer', fromMoments: 3, fromAnswers: 1, fromHeart: false }], resetAt: null };
    await env.s().loadLearned();
    env.srv.failForget = true;
    await env.s().forgetFacet('mood:calm');
    expect([env.s().learned.facets.length, env.s().toast?.key, env.s().pendingForgets]).toEqual([1, 'learned.forgetFailed', []]);
    env.srv.failForget = false;
    env.srv.online = false; // the phone does not know it yet
    await env.s().forgetFacet('mood:calm');
    expect([env.s().learned.facets.length, env.s().toast?.key, env.s().pendingForgets]).toEqual([0, 'learned.forgetOwed', ['mood:calm']]);
    env.srv.online = true;
    await env.s().loadLearned();
    expect(env.s().learned.facets).toEqual([]);
    await env.s().flushPending();
    expect([env.s().pendingForgets, env.srv.learned.facets]).toEqual([[], []]);
  });

  it('forgetting is refused offline with nothing changed', async () => {
    const env = await setup();
    env.srv.learned = { facets: [{ facetKey: 'mood:calm', copyKey: 'calm.softer', fromMoments: 3, fromAnswers: 1, fromHeart: false }], resetAt: null };
    await env.s().loadLearned();
    env.s().setOnline(false);
    await env.s().forgetFacet('mood:calm');
    expect(env.s().learned.facets).toHaveLength(1);
    expect(env.s().toast?.key).toBe('learned.offline');
  });

  it('deleting a moment: forget is on by default; the archive drops it; a playing set from it stops', async () => {
    const env = await setup();
    await env.toPlaying();
    const id = env.s().set.momentId!;
    await env.s().loadMoments();
    const r = await env.s().deleteMoment(id);
    expect(r).toBe('done');
    expect(env.srv.log.some((l) => l.event === `DELETE /api/moments/${id}?forget=true`)).toBe(true);
    expect(env.s().moments.items.find((m) => m.momentId === id)).toBeUndefined();
    expect(env.s().set.phase).toBe('idle');
    expect(env.player.playing).toBe(false);
    expect(env.s().toast?.key).toBe('mdel.doneForgot');
  });

  it('deleting without forgetting sends forget=false; a failed delete keeps the moment and says so', async () => {
    const env = await setup();
    env.s().tapPlate({ x: 0.1, y: 0.1 });
    await env.s().saveMoment();
    await env.s().loadMoments();
    const id = env.s().moments.items[0].momentId;
    env.srv.failDelete = true;
    expect(await env.s().deleteMoment(id, { forget: false })).toBe('failed');
    expect(env.s().moments.items.map((m) => m.momentId)).toEqual([id]);
    env.srv.failDelete = false;
    expect(await env.s().deleteMoment(id, { forget: false })).toBe('done');
    expect(env.srv.log.filter((l) => l.event.startsWith('DELETE')).map((l) => l.event)).toEqual([
      `DELETE /api/moments/${id}?forget=false`, `DELETE /api/moments/${id}?forget=false`,
    ]);
    expect(env.s().toast?.key).toBe('mdel.done');
  });
});
