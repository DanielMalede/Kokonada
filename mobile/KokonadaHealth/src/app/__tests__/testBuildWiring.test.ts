// The test build's composition glue (src/app/testBuildWiring.ts), on stateful fakes: the provider-link cache P3 reads,
// the consent modal router (the real request or the owner's preview), the kokonada://integrations relay, the preview's
// network-free status, and P9's session end into P1's machine.

import { createConsentAdapter } from '../adapters/consentAdapter.ts';
import { createBootStore } from '../../pages/P1/boot/useBoot.ts';
import { resolveRoute } from '../../pages/P1/boot/bootMachine.ts';
import type { IntegrationsPort, IntegrationsStatus } from '../ports/integrations.ts';
import { createLinkRelay, createProviderLinkCache, endSession, previewConsentApi, routeConsentModals } from '../testBuildWiring.ts';

const flush = () => new Promise((r) => setTimeout(r, 0));
const UID = 'a'.repeat(24);

function integrations(initial: IntegrationsStatus | 'fail') {
  let status = initial;
  let reads = 0;
  const port = {
    status: async () => {
      reads += 1;
      if (status === 'fail') throw new Error('offline');
      return status;
    },
  } as unknown as IntegrationsPort;
  return { port, set: (s: IntegrationsStatus | 'fail') => { status = s; }, reads: () => reads };
}
const linked = (on: boolean): IntegrationsStatus => ({ garmin: { linked: false }, spotifyConnected: on, youtubeConnected: false } as IntegrationsStatus);

describe('createProviderLinkCache', () => {
  it('is null until a read answers, then the server\'s spotifyConnected; a change tells the playback once', async () => {
    const i = integrations(linked(true));
    let refreshes = 0;
    const cache = createProviderLinkCache(i.port, () => { refreshes += 1; });
    expect(cache.linked()).toBeNull();
    await cache.refresh();
    expect(cache.linked()).toBe(true);
    expect(refreshes).toBe(1);
    await cache.refresh();
    expect(refreshes).toBe(1); // unchanged: no second refresh
    i.set(linked(false));
    await cache.refresh();
    expect(cache.linked()).toBe(false);
    expect(refreshes).toBe(2);
  });

  it('a failed read keeps the last answer (never flips a known link to unknown)', async () => {
    const i = integrations(linked(true));
    const cache = createProviderLinkCache(i.port, () => {});
    await cache.refresh();
    i.set('fail');
    await cache.refresh();
    expect(cache.linked()).toBe(true);
  });

  it('every status read through its port (P6, P9) updates it too', async () => {
    const i = integrations(linked(false));
    let refreshes = 0;
    const cache = createProviderLinkCache(i.port, () => { refreshes += 1; });
    expect(await cache.port.status()).toEqual(linked(false));
    expect(cache.linked()).toBe(false);
    i.set(linked(true));
    await cache.port.status();
    expect(cache.linked()).toBe(true);
    expect(refreshes).toBe(2);
  });

  it('forget() drops the answer (a session end): the next account starts unknown', async () => {
    const i = integrations(linked(true));
    const cache = createProviderLinkCache(i.port, () => {});
    await cache.refresh();
    cache.forget();
    expect(cache.linked()).toBeNull();
  });
});

describe('previewConsentApi + routeConsentModals', () => {
  function pair() {
    const events: string[] = [];
    let realReads = 0;
    const real = createConsentAdapter({
      api: { fetchStatus: async () => { realReads += 1; return { ok: true, data: { granted: true, currentVersion: 3, staleVersion: false } }; } },
      clientVersion: 3, categories: ['heart_rate'], present: () => events.push('real.present'), dismiss: () => events.push('real.dismiss'),
    });
    const preview = createConsentAdapter({
      api: previewConsentApi(3), clientVersion: 3, categories: ['heart_rate'],
      present: () => events.push('preview.present'), dismiss: () => events.push('preview.dismiss'),
    });
    return { real, preview, modal: routeConsentModals(real.modal, preview.modal), events, realReads: () => realReads };
  }

  it('the preview reads as not granted with no network at all, so it presents P5 (preview_only: capture is off)', async () => {
    const p = pair();
    const outcome = p.preview.port.request({ intent: 'connectHealth', origin: 'person' });
    await flush();
    expect(p.events).toEqual(['preview.present']);
    expect(p.realReads()).toBe(0);
    const current = p.modal.current();
    expect(current).toMatchObject({ intent: 'connectHealth', initial: { ok: true, granted: false, stale: false, currentVersion: 3 } });
    expect(p.modal.captureApproved).toBe(false);
    expect(await p.modal.grant({ requestId: current!.requestId, intent: 'connectHealth', locale: 'en' })).toBe('conflict');
    p.modal.settle(current!.requestId, 'unavailable');
    expect(await outcome).toBe('unavailable');
    expect(p.events).toEqual(['preview.present', 'preview.dismiss']);
    expect(p.modal.current()).toBeNull();
  });

  it('the real request (the owner\'s current grant) proceeds with no modal; the router reads the real one when both are idle', async () => {
    const p = pair();
    expect(await p.real.port.request({ intent: 'connectHealth', origin: 'person' })).toBe('proceed');
    expect(p.events).toEqual([]);
    expect(p.modal.current()).toBeNull();
    expect(p.modal.clientVersion).toBe(3);
  });

  it('the router serves the presented request: a real presentation wins over the preview', async () => {
    const events: string[] = [];
    const real = createConsentAdapter({
      api: { fetchStatus: async () => ({ ok: true, data: { granted: false, currentVersion: 3, staleVersion: false } }) },
      clientVersion: 3, categories: [], present: () => events.push('real.present'), dismiss: () => events.push('real.dismiss'),
    });
    const preview = createConsentAdapter({ api: previewConsentApi(3), clientVersion: 3, categories: [], present: () => {}, dismiss: () => {} });
    const modal = routeConsentModals(real.modal, preview.modal);
    const outcome = real.port.request({ intent: 'renew', origin: 'person' });
    await flush();
    const current = modal.current()!;
    expect(current.intent).toBe('renew');
    modal.settle(current.requestId, 'declined');
    expect(await outcome).toBe('declined');
    expect(events).toEqual(['real.present', 'real.dismiss']);
  });
});

describe('createLinkRelay', () => {
  it('delivers to a subscriber; with none, holds the latest one for the next subscriber, once', () => {
    const relay = createLinkRelay();
    relay.deliver('kokonada://integrations?music=spotify');
    const got: string[] = [];
    const off = relay.subscribe((u) => got.push(u));
    expect(got).toEqual(['kokonada://integrations?music=spotify']);
    relay.deliver('kokonada://integrations?error=spotify_x');
    expect(got).toHaveLength(2);
    off();
    const again: string[] = [];
    relay.subscribe((u) => again.push(u));
    expect(again).toEqual([]); // nothing held twice
  });

  it('takes only kokonada://integrations links', () => {
    const relay = createLinkRelay();
    expect(relay.accepts('kokonada://integrations?music=spotify')).toBe(true);
    expect(relay.accepts('kokonada://integrations')).toBe(true);
    expect(relay.accepts('kokonada://other')).toBe(false);
    expect(relay.accepts('https://evil.example/kokonada://integrations')).toBe(false);
  });
});

describe('endSession', () => {
  it('P9\'s end reaches P1\'s machine for its own epoch: loggedOut and accountDeleted', () => {
    for (const reason of ['loggedOut', 'accountDeleted'] as const) {
      const store = createBootStore();
      store.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: true, connectResolved: true }, epoch: 4 } as never);
      expect(resolveRoute(store.getState()).name).toBe('main');
      endSession(store, reason, () => 9);
      expect(store.getState().facts.session).toBe('ending');
      expect(store.getState().facts.endReason).toBe(reason);
    }
  });

  it('with no session it does nothing', () => {
    const store = createBootStore();
    const before = store.getState();
    endSession(store, 'loggedOut', () => 9);
    expect(store.getState()).toBe(before);
  });
});

describe('endSession · the machine holds no epoch (a boot restored the session: LOCAL_READ carries none)', () => {
  it('ends with the session epoch now', () => {
    const store = createBootStore();
    store.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: true, connectResolved: true } });
    endSession(store, 'loggedOut', () => 9);
    expect(store.getState().facts.session).toBe('ending');
    expect(store.getState().endingEpoch).toBe(9);
  });
});

describe('draftLegalDoc (ROWS_OWED #134: the reader never opens empty in the test build)', () => {
  const { draftLegalDoc } = require('../testBuildWiring.ts') as typeof import('../testBuildWiring.ts');
  it.each(['privacy', 'terms'] as const)('%s: a DRAFT-marked document with a heading and one paragraph, no document prose', (doc) => {
    const d = draftLegalDoc(doc, 'en');
    expect(d.doc).toBe(doc);
    expect(d.language).toBe('en');
    expect(d.title).toMatch(/DRAFT/);
    expect(d.dateLabel).toMatch(/DRAFT/);
    expect(d.sections).toHaveLength(1);
    expect(d.sections[0]!.heading.length).toBeGreaterThan(0);
    expect(d.sections[0]!.paragraphs.join(' ')).toMatch(/not (in|bundled)/i);
  });
  it('keeps the requested language', () => {
    expect(draftLegalDoc('privacy', 'he').language).toBe('he');
  });
});
