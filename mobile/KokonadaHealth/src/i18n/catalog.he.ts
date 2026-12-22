// The Hebrew copy catalog (PR-SEAMS; the B1-B3 build plan, D5 A; B1 charter §0.3 and §0.6, COPY BASE).
// Frozen as the key sets the charters list, so the page lanes of B1, B2 and B3 build in parallel. No key
// carries final wording here (T11 does not fire):
//   · an N key's text is its placeholder ⟦key⟧ until the designer words it at the page's G8d (P12 §7's
//     brand.mark.a11y is the one text a charter gives);
//   · an R key (T11, legal, every slot with a legal duty) has no text in this tree (F3-B; CopyPort's
//     regulated-text rule). It is held, proposed, for the owner at M4 (RA-121); the held branch fills it.
// Hebrew joins at the cutover through the held branch (CopyPort's SUPPORTED_LOCALES is en): this file holds
// the same key sets as catalog.en.ts, so parity holds from the first commit (src/i18n/__tests__/catalogs.test.ts).
// A key a charter names only as a family (`shell.error.*`, `session.failure.*`, `playing.*`, …) enters with
// its page lane, and B3's pages list theirs at their G9 (TASKS UI-361).

import type { Catalog } from '../design/v2/copy/CopyPort.ts';
import type { HeldCatalog, HeldEntry } from './catalog.en.ts';

const HELD: HeldEntry = { status: 'proposed', text: null, by: 'owner/M4' };

/** The N keys, each with its placeholder. */
export const CATALOG_HE: Catalog = {
  // P1 §8 (N)
  'shell.nav.session': '⟦shell.nav.session⟧',
  'shell.nav.body': '⟦shell.nav.body⟧',
  'shell.nav.archive': '⟦shell.nav.archive⟧',
  'shell.unreachable.title': '⟦shell.unreachable.title⟧',
  'shell.unreachable.still': '⟦shell.unreachable.still⟧',
  'shell.offline.body': '⟦shell.offline.body⟧',
  'shell.offline.retry': '⟦shell.offline.retry⟧',
  'shell.reconnecting': '⟦shell.reconnecting⟧',
  'shell.backOnline': '⟦shell.backOnline⟧',
  'shell.notice.readingsRejected': '⟦shell.notice.readingsRejected⟧',
  'shell.notice.dismiss': '⟦shell.notice.dismiss⟧',
  'shell.notice.sessionEnded': '⟦shell.notice.sessionEnded⟧',
  'shell.notice.signInIncomplete': '⟦shell.notice.signInIncomplete⟧',
  'shell.link.notConnected': '⟦shell.link.notConnected⟧',
  'shell.back': '⟦shell.back⟧',
  'shell.modal.close': '⟦shell.modal.close⟧',
  'shell.ending': '⟦shell.ending⟧',
  'age.field.month': '⟦age.field.month⟧',
  'age.field.year': '⟦age.field.year⟧',
  'age.continue': '⟦age.continue⟧',
  'age.hint': '⟦age.hint⟧',
  'age.invalid.month': '⟦age.invalid.month⟧',
  'age.invalid.year': '⟦age.invalid.year⟧',
  'age.invalid.future': '⟦age.invalid.future⟧',
  'age.blocked.close': '⟦age.blocked.close⟧',
  'legal.reader.close': '⟦legal.reader.close⟧',
  'legal.reader.version': '⟦legal.reader.version⟧',
  // P11 §6 (N)
  'brand.wordmark': '⟦brand.wordmark⟧',
  'signIn.google.a11y': '⟦signIn.google.a11y⟧',
  'signIn.busy': '⟦signIn.busy⟧',
  'signIn.error.network': '⟦signIn.error.network⟧',
  'signIn.error.noEmail': '⟦signIn.error.noEmail⟧',
  'signIn.error.rateLimited': '⟦signIn.error.rateLimited⟧',
  'signIn.error.rateLimitedLater': '⟦signIn.error.rateLimitedLater⟧',
  'signIn.error.server': '⟦signIn.error.server⟧',
  'signIn.error.rejected': '⟦signIn.error.rejected⟧',
  'signIn.error.generic': '⟦signIn.error.generic⟧',
  'signIn.error.termsOutdated': '⟦signIn.error.termsOutdated⟧',
  'signIn.error.attestationRequired': '⟦signIn.error.attestationRequired⟧',
  'signIn.wait.hint': '⟦signIn.wait.hint⟧',
  'signIn.wait.over': '⟦signIn.wait.over⟧',
  // P10 §6 (N)
  'onboarding.continue': '⟦onboarding.continue⟧',
  'onboarding.begin': '⟦onboarding.begin⟧',
  'onboarding.skip': '⟦onboarding.skip⟧',
  'onboarding.pager.a11y': '⟦onboarding.pager.a11y⟧',
  'onboarding.plate.hint': '⟦onboarding.plate.hint⟧',
  // P12 §7 (N; the charter gives the text)
  'brand.mark.a11y': 'Kokonada',
  // B2 P2 §7 (N, and N with a G5 condition)
  'session.commit': '⟦session.commit⟧',
  'session.genesis.finding': '⟦session.genesis.finding⟧',
  'session.genesis.building': '⟦session.genesis.building⟧',
  'session.failure.offline': '⟦session.failure.offline⟧',
  'session.failure.generic': '⟦session.failure.generic⟧',
  'session.list.open': '⟦session.list.open⟧',
  'session.list.close': '⟦session.list.close⟧',
  'session.undo': '⟦session.undo⟧',
  'session.clear': '⟦session.clear⟧',
  'session.context.open': '⟦session.context.open⟧',
  'session.plate.hint': '⟦session.plate.hint⟧',
  'session.note.hint': '⟦session.note.hint⟧',
  // B2 P3 §7 and spec (N; provider.beta in compliance's words)
  'playing.restricted.body': '⟦playing.restricted.body⟧',
  'playing.coverFailed.body': '⟦playing.coverFailed.body⟧',
  'playing.coverFailed.retry': '⟦playing.coverFailed.retry⟧',
  'playing.notInstalled.body': '⟦playing.notInstalled.body⟧',
  'strip.coverFailed': '⟦strip.coverFailed⟧',
  'provider.beta': '⟦provider.beta⟧',
  // B2 P4 §3 and §6 (N, and N with a G5 condition)
  'receipt.title': '⟦receipt.title⟧',
  'receipt.stale': '⟦receipt.stale⟧',
  'receipt.close': '⟦receipt.close⟧',
  'receipt.legend.ceiling': '⟦receipt.legend.ceiling⟧',
  'receipt.activity.driven': '⟦receipt.activity.driven⟧',
  'receipt.activity.cadence': '⟦receipt.activity.cadence⟧',
  'receipt.aim.brightness.fromPoints': '⟦receipt.aim.brightness.fromPoints⟧',
  'receipt.manageHc': '⟦receipt.manageHc⟧',
  // B2 P7 §3 and §6 (N; body.garmin.bodyBattery locked)
  'body.refresh': '⟦body.refresh⟧',
  'body.age': '⟦body.age⟧',
  'body.access.partial': '⟦body.access.partial⟧',
  'body.garmin.bodyBattery': '⟦body.garmin.bodyBattery⟧',
};

/** The R keys, held for owner/M4. */
export const HELD_HE: HeldCatalog = {
  // P1 §8 (R)
  'shell.notice.accountDeleted': HELD,
  'shell.notice.policyChanged': HELD,
  'age.title': HELD,
  'age.notice': HELD,
  'age.controller': HELD,
  'age.consent.label': HELD,
  'age.blocked.title': HELD,
  'age.blocked.body': HELD,
  'age.blocked.mistake': HELD,
  'legal.reader.hint': HELD,
  'legal.reader.online': HELD,
  // P11 §6 (R)
  'signIn.tagline': HELD,
  'signIn.notice.firstLayer.who': HELD,
  'signIn.notice.firstLayer.recipients': HELD,
  'signIn.notice.firstLayer.choice': HELD,
  'signIn.parental': HELD,
  'signIn.terms.label': HELD,
  // shared: P10 §6, P11 §6, B2 §0.3 (R)
  'legal.aiDisclosure.short': HELD,
  'legal.medical.disclaimer': HELD,
  'legal.medical.consult': HELD,
  // B2 P2 §7 (R)
  'session.heart.explain': HELD,
  'session.genesis.assembling': HELD,
  // B2 P4 §6 (R)
  'receipt.trust': HELD,
  'receipt.aim.tempo': HELD,
  // B2 P7 §6 (R)
  'body.state.readAs': HELD,
  'state.fallback': HELD,
  // BE-583 (R): the note on a learned facet a heart rate informed (H-09 fromHeart). Health copy: held for the owner (c)
  'learned.fromHeart.note': HELD,
};
