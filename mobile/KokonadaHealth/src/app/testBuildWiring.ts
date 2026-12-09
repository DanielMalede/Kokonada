// TEST BUILD ONLY (own:v2-test-build): the composition's glue between the page lanes' ports, kept pure so each piece is
// tested on stateful fakes (testBuildComposition.tsx binds them to the real adapters).
//
//   · createProviderLinkCache: P3's providerLinked (the server's spotifyConnected), read through the one integrations
//     port P6 and P9 also read, so any status read keeps it current; a change refreshes the playback port.
//   · previewConsentApi + routeConsentModals: the owner's way to SEE P5 (his grant is current, so a real request never
//     presents it). The preview adapter reads a fixed "not granted" status with no network at all, and grant() stays
//     `conflict` while capture is off, so P5 shows preview_only and nothing is sent. P5's one modal context serves
//     whichever adapter presented, the real one first.
//   · createLinkRelay: P1's kokonada://integrations delivery handed to P6 (held for the next subscriber when P6 is not
//     mounted yet), instead of a second Linking listener.
//   · endSession: P9's own end (loggedOut, accountDeleted) into P1's machine.

import type { ConsentApi, ConsentModal } from './adapters/consentAdapter.ts';
import type { IntegrationsPort } from './ports/integrations.ts';
import type { BootStore } from '../pages/P1/boot/useBoot.ts';
import type { LegalDoc, LegalDocName } from './ports/shell.ts';
import type { CatalogLanguage } from './ports/common.ts';

export interface ProviderLinkCache {
  /** true or false once a read answered; null before. */
  linked(): boolean | null;
  /** One status read; a failed one keeps the last answer. */
  refresh(): Promise<void>;
  /** The session ended: the next account starts unknown. */
  forget(): void;
  /** The integrations port with its status reads feeding the cache. */
  readonly port: IntegrationsPort;
}

export function createProviderLinkCache(integrations: IntegrationsPort, onChange: () => void): ProviderLinkCache {
  let value: boolean | null = null;
  const set = (next: boolean) => {
    if (next === value) return;
    value = next;
    onChange();
  };
  const status: IntegrationsPort['status'] = async () => {
    const s = await integrations.status();
    if (s && typeof s.spotifyConnected === 'boolean') set(s.spotifyConnected);
    return s;
  };
  const port = Object.assign(Object.create(Object.getPrototypeOf(integrations) as object) as IntegrationsPort, integrations, { status });
  return {
    linked: () => value,
    refresh: async () => {
      try {
        await status();
      } catch {
        /* the last answer stands */
      }
    },
    forget: () => {
      if (value === null) return;
      value = null;
      onChange();
    },
    port,
  };
}

/** The preview's status: not granted at the current version, answered locally (no request). */
export function previewConsentApi(currentVersion: number): ConsentApi {
  return { fetchStatus: async () => ({ ok: true, data: { granted: false, currentVersion, staleVersion: false } }) };
}

/** P5's one modal: the adapter that presented, the real one first; with none presented, the real one. */
export function routeConsentModals(real: ConsentModal, preview: ConsentModal): ConsentModal {
  const active = (): ConsentModal => (real.current() !== null ? real : preview.current() !== null ? preview : real);
  return {
    current: () => active().current(),
    read: () => active().read(),
    grant: (o) => active().grant(o),
    compensate: (id) => active().compensate(id),
    categories: () => active().categories(),
    get captureApproved() { return active().captureApproved; },
    get clientVersion() { return active().clientVersion; },
    newRequestId: () => active().newRequestId(),
    settle: (id, outcome) => {
      // each ignores a request id that is not its own
      real.settle(id, outcome);
      preview.settle(id, outcome);
    },
  };
}

const INTEGRATIONS_LINK = /^kokonada:\/\/integrations(?:[/?#]|$)/i;

export interface LinkRelay {
  accepts(url: string): boolean;
  deliver(url: string): void;
  subscribe(onUrl: (url: string) => void): () => void;
}

export function createLinkRelay(): LinkRelay {
  const listeners = new Set<(url: string) => void>();
  let held: string | null = null;
  return {
    accepts: (url) => INTEGRATIONS_LINK.test(url),
    deliver(url) {
      if (listeners.size === 0) {
        held = url;
        return;
      }
      for (const fn of [...listeners]) fn(url);
    },
    subscribe(onUrl) {
      listeners.add(onUrl);
      if (held !== null) {
        const url = held;
        held = null;
        onUrl(url);
      }
      return () => { listeners.delete(onUrl); };
    },
  };
}

/** P9's own end, for the session the machine holds (a boot-restored session carries no epoch there: the current one). */
export function endSession(store: BootStore, reason: 'loggedOut' | 'accountDeleted', currentEpoch: () => number): void {
  const state = store.getState();
  if (state.facts.session !== 'active') return;
  const epoch = state.epoch ?? currentEpoch();
  store.dispatch(reason === 'loggedOut' ? { type: 'LOGGED_OUT', epoch } : { type: 'ACCOUNT_DELETED', epoch });
}

// ROWS_OWED #134: no legal document is bundled yet (the held branch), so P1's reader opened an EMPTY frame from P9, P14
// and P11's privacy link. In the test build it opens this marker instead: a DRAFT title and one line saying the document
// is not in this build. It carries no privacy-policy or terms prose (that text is the owner's class (c) decision).
const DRAFT_LEGAL: Record<LegalDocName, { en: string; he: string }> = {
  privacy: { en: 'Privacy policy — DRAFT', he: 'מדיניות פרטיות — טיוטה' },
  terms: { en: 'Terms of use — DRAFT', he: 'תנאי שימוש — טיוטה' },
};

export function draftLegalDoc(doc: LegalDocName, language: CatalogLanguage): LegalDoc {
  const he = language === 'he';
  return {
    doc,
    language,
    version: 0,
    dateLabel: he ? 'טיוטה' : 'DRAFT',
    title: he ? DRAFT_LEGAL[doc].he : DRAFT_LEGAL[doc].en,
    sections: [
      {
        heading: he ? 'גרסת בדיקה' : 'Test build',
        paragraphs: [
          he
            ? 'המסמך הסופי לא כלול בגרסת הבדיקה הזו. הוא יתווסף לפני השחרור.'
            : 'The final document is not bundled in this test build. It is added before release.',
        ],
      },
    ],
  };
}
