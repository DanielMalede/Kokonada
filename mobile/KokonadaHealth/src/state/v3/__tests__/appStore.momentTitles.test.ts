// BE-722 / MB-487: "what played" with titles, from H-12. The server keeps ids only and asks Spotify when the moment is
// looked at; the store holds the answer for the open sheet (or the receipt) and nothing else. Real store over the
// stateful fake server (its H-12 route pages the moment's ids and names the ones the fake Spotify has).
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { momentTrackTitles, NO_MOMENT_TITLES } from '../appStore';

const tick = async (n = 6) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
const harness = async () => {
  const local = new FakeLocal();
  const h = await accountHarness({ local, device: new FakeDevice(), signedIn: true });
  await tick();
  h.s().go('session');
  return { ...h, local };
};
type H = Awaited<ReturnType<typeof harness>>;
const id = (n: number) => `T${String(n).padStart(21, '0')}`;
const COVER = 'https://i.scdn.co/image/ab67616d00001e02cover';

/** A played set whose moment holds `n` track ids, `named` of which the fake Spotify knows. */
async function momentWith(h: H, n: number, named = n): Promise<string> {
  h.s().tapPlate({ x: 0.4, y: -0.2 }); h.s().setContext('walking');
  await h.s().makeSet(); await tick();
  const momentId = h.s().set.momentId!;
  await h.s().endSet('user_stopped'); await tick();
  const m = h.srv.moments.find((x) => x.momentId === momentId)!;
  m.tracks = Array.from({ length: n }, (_, i) => ({ id: id(i + 1) }));
  for (let i = 1; i <= named; i += 1) h.srv.titles.set(id(i), { title: `Song ${i}`, artists: [`Artist ${i}`], art: i === 1 ? COVER : 'https://evil.example/c.jpg' });
  return momentId;
}
const view = (h: H, momentId: string) => momentTrackTitles(h.s(), momentId);

describe('opening a moment loads its titles', () => {
  it('loading, then ready with the title, the artists and the cover (a foreign host is null), in the stored order', async () => {
    const h = await harness();
    const momentId = await momentWith(h, 3);
    const p = h.s().openMoment(momentId);
    await tick(2);
    await p; await tick();
    const v = view(h, momentId);
    expect(v).toMatchObject({ state: 'ready', total: 3, next: null, complete: true, failure: null, loadingMore: false });
    expect(v.tracks.map((t) => [t.id, t.title, t.artists, t.art])).toEqual([
      [id(1), 'Song 1', ['Artist 1'], COVER],
      [id(2), 'Song 2', ['Artist 2'], null],
      [id(3), 'Song 3', ['Artist 3'], null],
    ]);
  });

  it('the state is "loading" while H-12 is on its way, and idle for any other moment id', async () => {
    const h = await harness();
    const momentId = await momentWith(h, 2);
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const real = h.srv.http.request.bind(h.srv.http);
    h.srv.http.request = (async (method: Parameters<typeof real>[0], path: string, body?: unknown, headers?: Record<string, string>) => {
      if (path.includes('/tracks?')) await gate;
      return real(method, path, body, headers);
    }) as typeof h.srv.http.request;
    await h.s().openMoment(momentId);
    await tick();
    expect(view(h, momentId).state).toBe('loading');
    expect(view(h, 'someone-else')).toBe(NO_MOMENT_TITLES);
    release(); await tick();
    expect(view(h, momentId).state).toBe('ready');
    expect(view(h, 'someone-else').state).toBe('idle');
  });

  it('a moment with no tracks (a note, or expired) asks nothing', async () => {
    const h = await harness();
    const momentId = await momentWith(h, 2);
    h.srv.moments.find((x) => x.momentId === momentId)!.tracks = null;
    await h.s().openMoment(momentId); await tick();
    expect(view(h, momentId).state).toBe('idle');
    expect(h.srv.titlesAsked).toEqual([]);
  });

  it('the receipt loads them too', async () => {
    const h = await harness();
    const momentId = await momentWith(h, 2);
    await h.s().openReceipt(momentId, 'archive'); await tick();
    expect(view(h, momentId)).toMatchObject({ state: 'ready', tracks: [{ title: 'Song 1' }, { title: 'Song 2' }] });
  });
});

describe('partial answers and failures', () => {
  it('a track Spotify did not name is title: null and the list says it is not complete', async () => {
    const h = await harness();
    const momentId = await momentWith(h, 3, 3);
    h.srv.titlesPartial = 1;
    await h.s().openMoment(momentId); await tick();
    const v = view(h, momentId);
    expect(v.state).toBe('ready');
    expect(v.complete).toBe(false);
    expect(v.tracks.map((t) => t.title)).toEqual(['Song 1', null, null]);
  });

  it.each([
    [409, 'SPOTIFY_NOT_CONNECTED'], [409, 'RECONNECT_REQUIRED'], [409, 'SPOTIFY_REFUSED'], [503, 'SPOTIFY_BUSY'], [502, 'SPOTIFY_UNAVAILABLE'], [429, 'RATE_LIMITED'],
  ])('%s %s is "failed" with that code, and a retry after the cause is gone loads them', async (status, code) => {
    const h = await harness();
    const momentId = await momentWith(h, 2);
    h.srv.titlesFail = { status, code };
    await h.s().openMoment(momentId); await tick();
    expect(view(h, momentId)).toMatchObject({ state: 'failed', failure: code, tracks: [] });
    h.srv.titlesFail = null;
    await h.s().loadMomentTitles(momentId); await tick();
    expect(view(h, momentId)).toMatchObject({ state: 'ready', failure: null, tracks: [{ title: 'Song 1' }, { title: 'Song 2' }] });
  });

  it('a failed answer keeps the wait the server asked for; an answer that is not our server\'s is not "no connection" (MB-606, MB-608)', async () => {
    const h = await harness();
    const momentId = await momentWith(h, 2);
    await h.s().openMoment(momentId); await tick();
    h.svc.moments.tracks = async () => ({ ok: false, status: 429, code: 'RATE_LIMITED', retryAfterSec: 40, error: 'x' });
    await h.s().loadMomentTitles(momentId);
    expect(view(h, momentId)).toMatchObject({ failure: 'RATE_LIMITED', retryAfterSec: 40 });
    h.svc.moments.tracks = async () => ({ ok: false, malformed: true, error: 'invalid response body' });
    await h.s().loadMomentTitles(momentId);
    expect(view(h, momentId)).toMatchObject({ failure: 'SERVER', retryAfterSec: null });
  });

  it('no network is "failed" with OFFLINE, and an unknown server answer is SERVER', async () => {
    const h = await harness();
    const momentId = await momentWith(h, 2);
    await h.s().openMoment(momentId); await tick();
    h.srv.online = false;
    await h.s().loadMomentTitles(momentId); await tick();
    expect(view(h, momentId)).toMatchObject({ state: 'failed', failure: 'OFFLINE' });
    h.srv.online = true;
    h.srv.titlesFail = { status: 500, code: 'INTERNAL' };
    await h.s().loadMomentTitles(momentId); await tick();
    expect(view(h, momentId)).toMatchObject({ state: 'failed', failure: 'SERVER' });
  });
});

describe('paging', () => {
  it('"more" asks for the next page and appends it; the last page ends it', async () => {
    const h = await harness();
    const momentId = await momentWith(h, 25);
    await h.s().openMoment(momentId); await tick();
    expect(view(h, momentId)).toMatchObject({ state: 'ready', total: 25, next: 20 });
    expect(view(h, momentId).tracks).toHaveLength(20);
    await h.s().moreMomentTitles(); await tick();
    const v = view(h, momentId);
    expect(v.tracks.map((t) => t.id)).toEqual(Array.from({ length: 25 }, (_, i) => id(i + 1)));
    expect(v).toMatchObject({ next: null, loadingMore: false });
    expect(h.srv.titlesAsked).toEqual([0, 20]);
    await h.s().moreMomentTitles(); await tick();
    expect(h.srv.titlesAsked).toEqual([0, 20]); // nothing more to ask
  });
});

describe('released when the sheet closes, never persisted', () => {
  it('closing the sheet releases them; reopening asks again', async () => {
    const h = await harness();
    const momentId = await momentWith(h, 2);
    await h.s().openMoment(momentId); await tick();
    expect(view(h, momentId).state).toBe('ready');
    h.s().closeSheet();
    expect(h.s().momentTitles).toEqual(NO_MOMENT_TITLES);
    await h.s().openMoment(momentId); await tick();
    expect(h.srv.titlesAsked).toEqual([0, 0]);
  });

  it('an answer that lands after the sheet closed is dropped', async () => {
    const h = await harness();
    const momentId = await momentWith(h, 2);
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const real = h.srv.http.request.bind(h.srv.http);
    h.srv.http.request = (async (method: Parameters<typeof real>[0], path: string, body?: unknown, headers?: Record<string, string>) => {
      if (path.includes('/tracks?')) await gate;
      return real(method, path, body, headers);
    }) as typeof h.srv.http.request;
    await h.s().openMoment(momentId); await tick();
    h.s().closeSheet();
    release(); await tick();
    expect(h.s().momentTitles).toEqual(NO_MOMENT_TITLES);
  });

  it('another moment replaces them, and the first one\'s late answer does not come back', async () => {
    const h = await harness();
    const a = await momentWith(h, 2);
    h.s().newSet(); h.s().clear();
    h.s().tapPlate({ x: -0.2, y: 0.3 });
    await h.s().makeSet(); await tick();
    const b = h.s().set.momentId!;
    await h.s().endSet('user_stopped'); await tick();
    h.srv.moments.find((x) => x.momentId === b)!.tracks = [{ id: id(1) }];
    await h.s().openMoment(a); await tick();
    await h.s().openMoment(b); await tick();
    expect(view(h, a).state).toBe('idle');
    expect(view(h, b)).toMatchObject({ state: 'ready', total: 1 });
  });

  it('leaving the receipt releases them', async () => {
    const h = await harness();
    const momentId = await momentWith(h, 2);
    await h.s().openReceipt(momentId, 'archive'); await tick();
    expect(view(h, momentId).state).toBe('ready');
    h.s().go('session');
    expect(h.s().momentTitles).toEqual(NO_MOMENT_TITLES);
  });

  it('nothing of it reaches the phone: no title, artist or cover in what the store wrote to its local storage', async () => {
    const h = await harness();
    const momentId = await momentWith(h, 3);
    await h.s().openMoment(momentId); await tick();
    expect(view(h, momentId).state).toBe('ready');
    h.s().closeSheet();
    const disk = JSON.stringify([...h.local.disk.entries()]);
    expect(disk).not.toMatch(/Song \d|Artist \d|scdn/);
  });
});
