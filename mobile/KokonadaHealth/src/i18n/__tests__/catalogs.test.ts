import { checkCopy, type CopySpec } from '../../design/v2/copy/CopyPort';
import { CATALOG_EN, HELD_EN } from '../catalog.en';
import { CATALOG_HE, HELD_HE } from '../catalog.he';

// PR-SEAMS (the B1-B3 build plan, D5 A), then C0 of the full test build (D7, all 13 pages): the copy catalogs,
// frozen as the key sets the specs list, so the page lanes build in parallel and never edit these files:
//   · an N key carries its spec's words, EN and HE, as each page's spec §Copy table gives them; a key the spec
//     words only "as v1", or that no spec words, keeps its placeholder ⟦key⟧ (and so does a Hebrew the spec
//     does not give) until one serial copy owner words it;
//   · an R key (T11, legal, every slot with a legal duty: B1 charter §0.3) has no text at all in this tree
//     (F3-B, CopyPort's regulated-text rule). It is listed as held, `proposed`, for owner/M4 (RA-121).
// Hebrew joins at the cutover through the held branch (CopyPort's SUPPORTED_LOCALES): catalog.he.ts holds
// the same key sets, so parity is checked from the first commit.

const PLACEHOLDER = /^⟦[a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)*⟧$/;
/** A sample of the specs' words, verbatim (key, EN, HE), one or more per page. */
const SPEC_WORDS: ReadonlyArray<readonly [string, string, string]> = [
  ['shell.nav.session', 'Session', 'סשן'],
  ['age.invalid.year', 'Enter a year from {min} to {max}.', 'יש להזין שנה בין {min} ל-{max}.'],
  ['onboarding.pager.a11y', 'Step {n} of {m}', 'שלב {n} מתוך {m}'],
  ['signIn.error.rateLimited', 'Too many tries. Try again in {minutes, plural, one {# minute} other {# minutes}}.',
    'יותר מדי ניסיונות. אפשר לנסות שוב בעוד {minutes, plural, one {דקה} two {שתי דקות} other {# דקות}}.'],
  ['signIn.google.a11y', 'Sign in with Google', 'Sign in with Google'],
  ['brand.mark.a11y', 'Kokonada', 'Kokonada'],
  ['session.commit', 'Tune the music', 'לכוונן את המוזיקה'],
  ['activity.windingDown', 'Winding down', 'לקראת סוף היום'],
  ['provider.beta', 'Playing through Spotify is in testing.', 'הניגון דרך Spotify נמצא בבדיקה.'],
  ['receipt.aim.energy.low', 'Calm', 'רגוע'],
  ['body.access.partial', 'Some readings aren\'t shared with Kokonada.', 'חלק מהמדידות לא משותפות עם Kokonada.'],
  ['consent.check.error', 'Kokonada couldn\'t check this right now.', 'Kokonada לא הצליחה לבדוק את זה כרגע.'],
  ['connect.strap.permissionDenied', 'Kokonada needs the Nearby devices permission to read the strap.', 'Kokonada צריכה את ההרשאה \'מכשירים בקרבת מקום\' כדי לקרוא את הרצועה.'],
  ['archive.row.points.a11y', '{n, plural, one {One point} other {# points}}', '{n, plural, one {נקודה אחת} two {שתי נקודות} other {# נקודות}}'],
  ['you.withdrawing', 'Turning off health data…', 'מפסיקים את השימוש במידע הבריאותי…'],
  ['about.version', 'Version {name} ({code})', 'גרסה {name} ({code})'],
];

/** The N keys no spec words (an "as v1" key, a format pattern, a key the charters named): their placeholder. */
const UNWORDED = ['session.list.open', 'session.list.close', 'session.undo', 'session.clear', 'session.context.open', 'session.plate.hint',
  'session.note.hint', 'playing.notInstalled.body', 'playing.title', 'playing.cover.a11y', 'playing.coverRetrying.a11y', 'playing.position.a11y',
  'playing.connecting', 'playing.trackChanged.a11y', 'playing.liveArrived.a11y', 'playing.empty.title', 'playing.empty.action',
  'playing.endOfSet.title', 'playing.more', 'playing.more.offline', 'playing.disconnected.body', 'playing.reconnect', 'playing.needsSignIn.body',
  'playing.signIn', 'playing.noProvider.body', 'playing.why', 'playing.upNext.open', 'playing.upNext.title', 'playing.upNext.empty',
  'receipt.stale', 'receipt.partial.aims', 'body.refresh', 'body.age', 'body.garmin.bodyBattery', 'body.section.heartRate', 'body.section.sleep',
  'body.section.garmin', 'body.metric.now', 'body.metric.latest', 'body.metric.resting', 'body.metric.hrv', 'body.metric.deep', 'body.metric.light',
  'body.metric.rem', 'body.live', 'body.sleep.night', 'body.headline.meta', 'body.updated', 'body.lastUpdated', 'body.refreshing',
  'body.error.network', 'body.error.malformed', 'body.error.retry', 'body.manageHc', 'time.weekday', 'time.date', 'time.dateYear', 'time.clock'];
const PLACEHOLDER_EN: readonly string[] = UNWORDED;
/** The spec gives EN only for these. */
const PLACEHOLDER_HE: readonly string[] = [...UNWORDED, 'linkBack.hint.app'];
const GERSHAYIM = '״';

const specOf = (n: Readonly<Record<string, string>>): CopySpec => Object.fromEntries(Object.keys(n).map((k) => [k, { class: 'N' as const }]));
const sorted = (o: object) => Object.keys(o).sort();

/** The voice-role guard (B1 charter §0.3, compliance P11-C5 and P10-C3): no U+05F4 in any text. */
const gershayimIn = (catalog: Readonly<Record<string, string>>) => Object.entries(catalog).filter(([, text]) => text.includes(GERSHAYIM)).map(([k]) => k);

describe('PR-SEAMS · the copy catalogs', () => {
  it('every N key passes the copy port\'s own check (well-formed key, non-blank text, the ICU subset)', () => {
    expect(checkCopy(specOf(CATALOG_EN), { en: CATALOG_EN })).toEqual([]);
    expect(checkCopy(specOf(CATALOG_HE), { en: CATALOG_HE })).toEqual([]);
  });

  it('an N key carries its spec\'s words, or its placeholder where no spec words it (C0, D7)', () => {
    for (const [locale, catalog, placeholders] of [['en', CATALOG_EN, PLACEHOLDER_EN], ['he', CATALOG_HE, PLACEHOLDER_HE]] as const) {
      const actual = Object.entries(catalog).filter(([key, text]) => text === `⟦${key}⟧` && PLACEHOLDER.test(text)).map(([k]) => k).sort();
      expect({ locale, placeholders: actual }).toEqual({ locale, placeholders: [...placeholders].sort() });
      for (const [key, text] of Object.entries(catalog)) expect({ key, stray: !placeholders.includes(key) && text.includes('⟦') }).toEqual({ key, stray: false });
    }
    for (const [key, en, he] of SPEC_WORDS) {
      expect({ key, en: CATALOG_EN[key], he: CATALOG_HE[key] }).toEqual({ key, en, he });
    }
  });

  it('carries every page\'s keys, B3 and the spec-only additions included (C0, D7)', () => {
    const n = ['shell.nav.you', 'shell.error.title', 'onboarding.plate.hint.a11y', 'signIn.terms.hint', 'session.options.open', 'activity.windingDown',
      'provider.cannotPlayHere.body', 'list.removeLatest', 'linkBack.hint.store', 'track.unknownArtist', 'receipt.aim.energy.high', 'body.error.server',
      'consent.submitting', 'connect.hc.notGiven', 'common.notNow', 'archive.row.points.a11y', 'time.clock', 'you.export.failed.busy', 'about.licences.row.a11y'];
    const r = ['onboarding.step.1.line', 'plate.a11y.hint', 'session.live.explain', 'receipt.readings.activityWatch', 'body.consent.stale.title',
      'consent.error.submit.renew', 'consent.version.proposed', 'connect.disconnect.spotify.body', 'you.ageConsent.confirm.lead', 'you.delete.confirm.body',
      'about.accessibility.statement', 'about.webDeletion.label'];
    for (const key of n) expect({ key, n: key in CATALOG_EN }).toEqual({ key, n: true });
    for (const key of r) expect({ key, held: key in HELD_EN }).toEqual({ key, held: true });
  });

  it('holds every R key without text, proposed, for owner/M4 (RA-121, F3-B)', () => {
    for (const held of [HELD_EN, HELD_HE]) {
      expect(Object.keys(held).length).toBeGreaterThan(0);
      for (const [key, entry] of Object.entries(held)) {
        expect({ key, entry }).toEqual({ key, entry: { status: 'proposed', text: null, by: 'owner/M4' } });
      }
    }
  });

  it('a held key is never also an N key, and the copy port refuses text for one', () => {
    const both = Object.keys(HELD_EN).filter((k) => Object.prototype.hasOwnProperty.call(CATALOG_EN, k));
    expect(both).toEqual([]);
    const key = 'age.notice';
    expect(Object.keys(HELD_EN)).toContain(key);
    const spec: CopySpec = { ...specOf(CATALOG_EN), [key]: { class: 'R', budget: { chars: 320, lines: 6 } } };
    expect(checkCopy(spec, { en: { ...CATALOG_EN, [key]: 'planted wording' } }).map((p) => `${p.code}:${p.key}`)).toEqual([`regulated-text:${key}`]);
  });

  it('en and he hold the same key sets', () => {
    expect(sorted(CATALOG_HE)).toEqual(sorted(CATALOG_EN));
    expect(sorted(HELD_HE)).toEqual(sorted(HELD_EN));
  });

  it('carries the names the charters fix, in their class', () => {
    // P1 §8: the age names are final (regulatory P11-10); P11 §6 and P10 §6; P12 §7.
    const n = ['age.field.month', 'age.field.year', 'age.continue', 'age.hint', 'age.invalid.month', 'age.invalid.year',
      'age.invalid.future', 'age.blocked.close', 'shell.notice.signInIncomplete', 'legal.reader.close', 'legal.reader.version',
      'signIn.wait.hint', 'signIn.wait.over', 'signIn.error.rateLimitedLater', 'onboarding.continue', 'onboarding.begin',
      'onboarding.skip', 'onboarding.pager.a11y', 'onboarding.plate.hint', 'brand.mark.a11y', 'session.failure.offline', 'session.failure.generic'];
    const r = ['age.title', 'age.notice', 'age.controller', 'age.consent.label', 'age.blocked.title', 'age.blocked.body',
      'age.blocked.mistake', 'shell.notice.accountDeleted', 'shell.notice.policyChanged', 'legal.reader.online', 'legal.reader.hint',
      'signIn.tagline', 'signIn.parental', 'signIn.terms.label', 'signIn.notice.firstLayer.who', 'signIn.notice.firstLayer.recipients',
      'signIn.notice.firstLayer.choice', 'legal.aiDisclosure.short', 'legal.medical.disclaimer', 'legal.medical.consult', 'session.heart.explain'];
    for (const key of n) expect({ key, n: key in CATALOG_EN }).toEqual({ key, n: true });
    for (const key of r) expect({ key, held: key in HELD_EN }).toEqual({ key, held: true });
  });

  it('carries no key the charters removed or struck', () => {
    const removed = [/^shell\.notice\.ageBlocked$/, /^shell\.offline\.(title|still)$/, /^signIn\.error\.playServices$/,
      /^signIn\.terms\.openFailed$/, /^signIn\.notice\.firstLayer\.use$/, /^signIn\.notice\.age$/, /^onboarding\.age\./, /^idle\.reason$/,
      /^session\.withdrawalOwed\./, /^body\.garmin\.readiness$/];
    const all = [...Object.keys(CATALOG_EN), ...Object.keys(HELD_EN)];
    expect(all.filter((k) => removed.some((re) => re.test(k)))).toEqual([]);
  });

  it('no text carries U+05F4, and a planted one is found', () => {
    expect(gershayimIn(CATALOG_EN)).toEqual([]);
    expect(gershayimIn(CATALOG_HE)).toEqual([]);
    expect(gershayimIn({ ...CATALOG_HE, 'signIn.tagline': `x${GERSHAYIM}y` })).toEqual(['signIn.tagline']);
  });
});
