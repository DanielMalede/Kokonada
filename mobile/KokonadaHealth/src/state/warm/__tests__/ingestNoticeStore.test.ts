// C6 (docs/design-v2/pages/B1/P1/charter.md:294-297): the ingest notice. The socket's connection_error
// (a reading the backend rejected, C4) reaches this pure store, which shows the quiet notice at most once
// per window (charter.md:905, "readings notice once per 10 min") on a monotonic clock (spec.md:116).

import { createIngestNoticeStore, ingestNoticeStore, INGEST_NOTICE_WINDOW_MS } from '../ingestNoticeStore';

function make(windowMs?: number) {
  let t = 1_000;
  const store = createIngestNoticeStore({ now: () => t, windowMs });
  return { store, advance: (ms: number) => { t += ms; }, set: (ms: number) => { t = ms; } };
}

describe('C6 · ingestNoticeStore', () => {
  it('the window is ten minutes', () => {
    expect(INGEST_NOTICE_WINDOW_MS).toBe(10 * 60_000);
  });

  it('starts hidden; a rejected reading shows the notice', () => {
    const { store } = make();
    expect(store.getState().visible).toBe(false);
    store.getState().readingRejected();
    expect(store.getState().visible).toBe(true);
  });

  it('a storm of rejections inside the window shows it once: one state change, no re-show after dismiss', () => {
    const { store, advance } = make();
    const changes: boolean[] = [];
    const unsubscribe = store.subscribe((s) => changes.push(s.visible));
    for (let i = 0; i < 50; i += 1) { store.getState().readingRejected(); advance(1_000); }
    expect(changes).toEqual([true]);
    store.getState().dismiss();
    store.getState().readingRejected();
    expect(store.getState().visible).toBe(false);
    unsubscribe();
  });

  it('after the window it shows again, measured from the last show', () => {
    const { store, advance } = make();
    store.getState().readingRejected();
    store.getState().dismiss();
    advance(INGEST_NOTICE_WINDOW_MS - 1);
    store.getState().readingRejected();
    expect(store.getState().visible).toBe(false);
    advance(1);
    store.getState().readingRejected();
    expect(store.getState().visible).toBe(true);
  });

  it('a clock that stepped back never stretches the window (RA-119): a remaining time longer than the window is over', () => {
    const { store, set } = make();
    set(10 * 60 * 60_000);
    store.getState().readingRejected();
    store.getState().dismiss();
    set(0); // ten hours back
    store.getState().readingRejected();
    expect(store.getState().visible).toBe(true);
  });

  it('dismiss and reset hide it; reset also forgets the window (a new session starts clean)', () => {
    const { store } = make();
    store.getState().readingRejected();
    store.getState().dismiss();
    expect(store.getState().visible).toBe(false);
    store.getState().reset();
    store.getState().readingRejected();
    expect(store.getState().visible).toBe(true);
    store.getState().reset();
    expect(store.getState().visible).toBe(false);
  });

  it('a window can be injected', () => {
    const { store, advance } = make(500);
    store.getState().readingRejected();
    store.getState().dismiss();
    advance(500);
    store.getState().readingRejected();
    expect(store.getState().visible).toBe(true);
  });

  it('the state holds no reading, no message and no payload: only whether the notice shows', () => {
    const { store } = make();
    store.getState().readingRejected();
    const data = Object.entries(store.getState()).filter(([, v]) => typeof v !== 'function').map(([k]) => k).sort();
    expect(data).toEqual(['visible']);
  });

  it('the app singleton runs on the monotonic clock, not the wall clock', () => {
    const dateNow = jest.spyOn(Date, 'now').mockImplementation(() => 0);
    const perf = jest.spyOn(globalThis.performance, 'now');
    let mono = 50_000_000;
    perf.mockImplementation(() => mono);
    try {
      const store = createIngestNoticeStore();
      store.getState().readingRejected();
      store.getState().dismiss();
      mono += INGEST_NOTICE_WINDOW_MS;
      store.getState().readingRejected();
      expect(store.getState().visible).toBe(true);
      expect(typeof ingestNoticeStore.getState().readingRejected).toBe('function');
    } finally {
      dateNow.mockRestore();
      perf.mockRestore();
    }
  });
});
