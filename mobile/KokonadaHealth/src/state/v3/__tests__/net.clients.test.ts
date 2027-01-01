// The v3 network clients against a stateful fake server (fakeServer.ts) that enforces the contract.
import { FakeServer } from './__fixtures__/fakeServer';
import { SetClient, type AckSocket } from '../../../net/setClient';
import { OfferClient } from '../../../net/offerClient';
import { MomentsApi } from '../../../net/momentsApi';
import { LearnedApi } from '../../../net/learnedApi';
import { PlanApi } from '../../../net/setClient';

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('SetClient (S-01…S-08)', () => {
  it('set_start: wire v3, a fresh reqId each time, the plan version, taps only — no text, no heart rate', async () => {
    const srv = new FakeServer();
    const c = new SetClient(srv.socket);
    const a = await c.start({ source: { kind: 'next' }, planVersion: 1, taps: [{ x: 0.2, y: 0.3 }], contextKey: 'walking', lang: 'he' });
    const b = await c.start({ source: { kind: 'next' }, planVersion: 1, taps: [{ x: 0.2, y: 0.3 }], contextKey: null, lang: 'he' });
    expect(a.reqId).not.toBe(b.reqId);
    const sent = srv.log.find((l) => l.event === 'set_start')!.payload;
    expect(sent).toEqual({ v: 3, reqId: a.reqId, from: { kind: 'next', planVersion: 1 }, taps: [{ x: 0.2, y: 0.3 }], contextKey: 'walking', lang: 'he' });
    expect(Object.keys(sent)).not.toContain('textPrompt');
    expect(a.ack).toEqual({ ok: true, setId: expect.any(String) });
    expect(b.ack.ok).toBe(true);
  });

  it('a stale plan version is refused by the server and reported as such', async () => {
    const srv = new FakeServer();
    const c = new SetClient(srv.socket);
    const r = await c.start({ source: { kind: 'next' }, planVersion: 99, taps: [{ x: 0, y: 0 }], contextKey: null, lang: 'he' });
    expect(r.ack).toEqual({ ok: false, code: 'PLAN_VERSION_CONFLICT' });
  });

  it('subscribe routes progress, ready and error by reqId; unsubscribe removes every listener', async () => {
    const srv = new FakeServer();
    const c = new SetClient(srv.socket);
    const seen: string[] = [];
    const off = c.subscribe({
      building: (e) => seen.push(`building:${e.reqId}:${e.code}`),
      ready: (e) => seen.push(`ready:${e.reqId}:${e.setId}:${e.plan.setLenMin}`),
      error: (e) => seen.push(`error:${e.reqId}:${e.reason}`),
    });
    const { reqId, ack } = await c.start({ source: { kind: 'next' }, planVersion: 1, taps: [{ x: 0, y: 0 }], contextKey: null, lang: 'he' });
    await flush();
    srv.push('playlist_building', { reqId, code: 'WARMING_UP' }); // the server says it only while a build is long
    expect(seen).toEqual([`ready:${reqId}:${(ack as any).setId}:40`, `building:${reqId}:WARMING_UP`]);
    off();
    expect(['playlist_ready', 'playlist_building', 'playlist_error', 'offer_candidate', 'body_state'].map((e) => srv.listenerCount(e))).toEqual([0, 0, 0, 0, 0]);
  });

  it('a playlist_ready without a v3 setId and plan (a legacy build) is not reported as ready', async () => {
    const srv = new FakeServer();
    const c = new SetClient(srv.socket);
    const ready = jest.fn();
    c.subscribe({ ready });
    srv.push('playlist_ready', { reqId: 1, tracks: [] });
    expect(ready).not.toHaveBeenCalled();
  });

  it('steer maps the direction, and the server refuses past STEER_MAX_CUM', async () => {
    const srv = new FakeServer();
    const c = new SetClient(srv.socket);
    const { ack } = await c.start({ source: { kind: 'next' }, planVersion: 1, taps: [{ x: 0, y: 0 }], contextKey: null, lang: 'he' });
    const setId = (ack as any).setId;
    await flush();
    expect((await c.playing(setId, '2026-12-17T10:00:00.000Z')).ok).toBe(true);
    const acks = [];
    for (let i = 0; i < 4; i++) acks.push(await c.steer(setId, 1, 60_000));
    expect(acks.map((a) => (a.ok ? a.shift : a.code))).toEqual([1, 1, 1, 'STEER_LIMIT']);
    const sent = srv.log.filter((l) => l.event === 'steer_set').map((l) => l.payload);
    expect(sent[0]).toEqual({ v: 3, setId, dir: 'livelier', reqId: expect.any(String), msToTrackEnd: 60_000 });
    expect(new Set(sent.map((p) => p.reqId)).size).toBe(4);
  });

  it('an ack that never comes resolves as CLIENT_TIMEOUT; a dead socket as DISCONNECTED — never a throw', async () => {
    jest.useFakeTimers();
    const silent: AckSocket = { on() {}, off() {}, emit() {}, emitWithAck: () => new Promise(() => {}) };
    const c = new SetClient(silent, { ackTimeoutMs: 1000 });
    const p = c.end('s1', 'user_stopped');
    jest.advanceTimersByTime(1000);
    await expect(p).resolves.toEqual({ ok: false, code: 'CLIENT_TIMEOUT' });
    jest.useRealTimers();
    const srv = new FakeServer();
    srv.online = false;
    await expect(new SetClient(srv.socket).end('s1', 'completed')).resolves.toEqual({ ok: false, code: 'DISCONNECTED' });
  });
});

describe('OfferClient (S-10, S-11, H-22)', () => {
  it('shown is counted once; the first answer wins and carries an idempotency key', async () => {
    const srv = new FakeServer({ hrOffers: true });
    srv.consent.grantId = 'g0';
    const sc = new SetClient(srv.socket);
    const oc = new OfferClient(srv.socket, srv.http);
    const { ack } = await sc.start({ source: { kind: 'next' }, planVersion: 1, taps: [{ x: 0, y: 0 }], contextKey: null, lang: 'he' });
    const setId = (ack as any).setId;
    await flush();
    await sc.playing(setId, '2026-12-17T10:00:00.000Z');
    const offerId = srv.issueOffer(setId, 'softer')!;
    expect(await oc.shown(setId, offerId)).toMatchObject({ ok: true, duplicate: false });
    expect(await oc.shown(setId, offerId)).toMatchObject({ ok: true, duplicate: true });
    expect(await oc.answer(setId, offerId, true, 60_000)).toMatchObject({ ok: true, accept: true, duplicate: false });
    expect(await oc.answer(setId, offerId, false, 60_000)).toMatchObject({ ok: true, accept: true, duplicate: true });
    const answers = srv.log.filter((l) => l.event === 'offer_answer').map((l) => l.payload);
    expect(answers[0]).toEqual({ v: 3, setId, offerId, accept: true, surface: 'card', idemKey: expect.any(String), msToTrackEnd: 60_000 });
    expect(await oc.features()).toEqual({ hrOffers: true });
  });

  it('features fail closed: no answer means offers off', async () => {
    const srv = new FakeServer({ hrOffers: true });
    srv.online = false;
    expect(await new OfferClient(srv.socket, srv.http).features()).toEqual({ hrOffers: false });
  });
});

describe('PlanApi (H-01, H-02)', () => {
  it('reads the draft and writes it with If-Match; a stale version is a conflict', async () => {
    const srv = new FakeServer();
    const api = new PlanApi(srv.http);
    const p = await api.get();
    expect(p.ok && p.data.planVersion).toBe(1);
    const put = await api.put({ ...(p as any).data, persistent: { ...(p as any).data.persistent, setLenMin: 20 } });
    expect(put.ok && put.data).toMatchObject({ planVersion: 2, persistent: { setLenMin: 20 } });
    expect(srv.log.find((l) => l.event === 'PUT /api/plan/next')!.payload.headers).toEqual({ 'If-Match': '1' });
    const stale = await api.put({ ...(p as any).data });
    expect(stale).toMatchObject({ ok: false, code: 'PLAN_VERSION_CONFLICT' });
  });
});

describe('MomentsApi and LearnedApi (H-04…H-11)', () => {
  it('a note moment carries a client id and no words; answers carry an Idempotency-Key; delete forgets by default', async () => {
    const srv = new FakeServer();
    const api = new MomentsApi(srv.http);
    const saved = await api.saveNote({ taps: [{ x: 0.1, y: 0.1 }], contextKey: 'resting' });
    expect(saved.ok).toBe(true);
    const body = srv.log.find((l) => l.event === 'POST /api/moments')!.payload.body;
    expect(Object.keys(body).sort()).toEqual(['clientAt', 'clientId', 'contextKey', 'taps']);
    const list = await api.list();
    expect(list.ok && list.data.items).toHaveLength(1);
    const id = (saved as any).data.momentId;
    await api.putAnswers(id, { fit: 'yes', reasons: [], howNow: null, mode: 'asked' });
    expect(srv.log.find((l) => l.event === `PUT /api/moments/${id}/answers`)!.payload.headers['Idempotency-Key']).toEqual(expect.any(String));
    expect((await api.remove(id)).ok).toBe(true);
    expect(srv.log.some((l) => l.event === `DELETE /api/moments/${id}?forget=true`)).toBe(true);
    expect((await api.list() as any).data.items).toHaveLength(0);
  });

  it('learned: list, forget one facet (URL-encoded), reset all', async () => {
    const srv = new FakeServer();
    srv.learned = { facets: [{ facetKey: 'ctx.walking.tempo', copyKey: 'learned.ctx.walking.tempo.steadier', fromMoments: 4, fromAnswers: 0, fromHeart: false }, { facetKey: 'time.evening.fit', copyKey: 'x', fromMoments: 0, fromAnswers: 5, fromHeart: false }], resetAt: null };
    const api = new LearnedApi(srv.http);
    expect((await api.get() as any).data.facets).toHaveLength(2);
    await api.forget('ctx.walking.tempo');
    expect((await api.get() as any).data.facets.map((f: any) => f.facetKey)).toEqual(['time.evening.fit']);
    await api.reset();
    expect((await api.get() as any).data.facets).toEqual([]);
    expect(srv.log.find((l) => l.event === 'POST /api/learned/reset')!.payload.headers['Idempotency-Key']).toEqual(expect.any(String));
  });
});
