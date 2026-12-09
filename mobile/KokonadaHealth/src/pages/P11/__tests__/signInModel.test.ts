// P11's model (spec S.1 item 6, S.2, §C "The rateLimited rule"; charter §2 C7, §3, §4): what the Well shows, when a
// press may start the port, and which notice a typed outcome draws. Pure: no clock of its own, no `stage`, no `message`.

import type { SignInOutcome } from '../../../app/ports/signIn.ts';
import {
  canStart,
  catalogLanguage,
  noticeFor,
  rateLimitedMinutes,
  scriptFor,
  wellView,
  P11_FOCUS_ORDER,
  splitContacts,
} from '../signInModel.ts';

const failed = (kind: Extract<SignInOutcome, { type: 'failed' }>['kind'], retryAfterSec?: number): SignInOutcome => ({
  type: 'failed',
  stage: 'exchange',
  kind,
  ...(retryAfterSec === undefined ? {} : { retryAfterSec }),
});

describe('P11 signInModel · the Well', () => {
  it('unticked holds the terms hint, whatever the wait', () => {
    expect(wellView({ ticked: false, waitHeld: false })).toBe('termsHint');
    expect(wellView({ ticked: false, waitHeld: true })).toBe('termsHint');
  });
  it('ticked while a wait runs holds the wait hint (F-WAIT B, RA-160)', () => {
    expect(wellView({ ticked: true, waitHeld: true })).toBe('waitHint');
  });
  it('ticked and free shows the Google button', () => {
    expect(wellView({ ticked: true, waitHeld: false })).toBe('button');
  });
});

describe('P11 signInModel · a press (QA-176, RA-160)', () => {
  it('starts only ticked, free of the latch and outside a wait', () => {
    expect(canStart({ ticked: true, busy: false, waitHeld: false })).toBe(true);
  });
  it.each([
    ['unticked', { ticked: false, busy: false, waitHeld: false }],
    ['busy', { ticked: true, busy: true, waitHeld: false }],
    ['inside a wait', { ticked: true, busy: false, waitHeld: true }],
    ['unticked inside a wait', { ticked: false, busy: false, waitHeld: true }],
  ])('%s: never', (_name, state) => {
    expect(canStart(state)).toBe(false);
  });
});

describe('P11 signInModel · the notice an outcome draws (S.2, item 94)', () => {
  it.each([
    ['network', 'signIn.error.network'],
    ['noEmail', 'signIn.error.noEmail'],
    ['server', 'signIn.error.server'],
    ['rejected', 'signIn.error.rejected'],
    ['unknown', 'signIn.error.generic'],
    ['termsOutdated', 'signIn.error.termsOutdated'],
    ['attestationRequired', 'signIn.error.attestationRequired'],
    // playServices is Google-stage and never drawn here; should one arrive, it is the generic words, never its own key.
    ['playServices', 'signIn.error.generic'],
  ] as const)('%s -> %s', (kind, key) => {
    expect(noticeFor(failed(kind))).toEqual({ key });
  });

  it('a success, a cancel, a refusal draw nothing; inProgress keeps what shows', () => {
    expect(noticeFor({ type: 'signedIn', stage: 'exchange' })).toBeNull();
    expect(noticeFor({ type: 'cancelled', stage: 'google' })).toBeNull();
    expect(noticeFor({ type: 'refused' })).toBeNull();
    expect(noticeFor({ type: 'inProgress' })).toBe('keep');
  });

  it.each([
    [900, 15],
    [61, 2],
    [60, 1],
    [30, 1],
    [1, 1],
  ])('rateLimited with Retry-After %i s shows %i minutes', (sec, minutes) => {
    expect(noticeFor(failed('rateLimited', sec))).toEqual({ key: 'signIn.error.rateLimited', args: { minutes } });
  });

  it.each([[undefined], [0], [-5], [901], [1.5], [Number.NaN]])('rateLimited with %p gives rateLimitedLater, no number', (sec) => {
    expect(noticeFor(failed('rateLimited', sec as number | undefined))).toEqual({ key: 'signIn.error.rateLimitedLater' });
  });

  it('minutes are the ceiling, at least 1, and none outside 1–900', () => {
    expect(rateLimitedMinutes(120)).toBe(2);
    expect(rateLimitedMinutes(121)).toBe(3);
    expect(rateLimitedMinutes(0)).toBeNull();
    expect(rateLimitedMinutes(901)).toBeNull();
  });
});

describe('P11 signInModel · language and script', () => {
  it('the catalog the page rendered, never the device', () => {
    expect(catalogLanguage('en')).toBe('en');
    expect(catalogLanguage('en-XA')).toBe('en');
    expect(catalogLanguage('he')).toBe('he');
    expect(catalogLanguage('he-IL')).toBe('he');
    expect(scriptFor('en')).toBe('latin');
    expect(scriptFor('he')).toBe('hebrew');
  });
});

describe('P11 signInModel · the focus order (spec X "Order"; D345-8)', () => {
  it('is pinned: the links, the terms box, then the status and the Google button', () => {
    expect(P11_FOCUS_ORDER).toEqual(['legalLinks.privacy', 'legalLinks.terms', 'termsBox', 'status', 'googleSignIn']);
  });
});

describe('P11 signInModel · splitContacts (the address never breaks mid-token, screen 156)', () => {
  it('cuts the address out of the running text and loses no character', () => {
    const text = 'Responsible: Kokonada · privacy@kokonada.com. When you sign in, it keeps a name.';
    const parts = splitContacts(text);
    expect(parts.filter((p) => p.contact).map((p) => p.text)).toEqual(['privacy@kokonada.com']);
    expect(parts.map((p) => p.text).join('')).toBe(text);
  });
  it('text with no address is one plain segment; an address alone is one contact', () => {
    expect(splitContacts('Hello there.')).toEqual([{ text: 'Hello there.', contact: false }]);
    expect(splitContacts('a.b@c.d.org')).toEqual([{ text: 'a.b@c.d.org', contact: true }]);
  });
});
