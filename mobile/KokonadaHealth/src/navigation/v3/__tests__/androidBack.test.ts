// Android's back, the prototype's BACK (:985-:994), as the root decides it: whether the phone leaves the app (the system
// handles the press) or the app handles it (the store's back). One case per row of the table.
import { phoneLeaves } from '../androidBack';

const at = (over: Partial<Parameters<typeof phoneLeaves>[0]>) => phoneLeaves({ screen: 'you', sheet: null, afterMode: false, onbStep: 0, ...over });

describe('Android back, by the prototype\'s table', () => {
  it(':985 the notification question, its system sheet, the background intro: handled (they answer "no")', () => {
    for (const kind of ['ntfask', 'ntfsys', 'bgintro'] as const) expect(at({ sheet: kind })).toBe(false);
  });
  it(':985 the remote withdrawal and the terms change: the app goes to the background', () => {
    expect(at({ sheet: 'remotewd' })).toBe(true);
    expect(at({ sheet: 'termschg' })).toBe(true);
    expect(at({ screen: 'session', sheet: 'termschg' })).toBe(true);
  });
  it(':986 any other sheet: handled, it closes (or steps back), on any screen, a gate too', () => {
    expect(at({ sheet: 'pick' })).toBe(false);
    expect(at({ screen: 'session', sheet: 'context' })).toBe(false);
    expect(at({ screen: 'remote', sheet: 'why' })).toBe(false);
  });
  it(':988 consent: handled, back to where it was opened from', () => {
    expect(at({ screen: 'consent' })).toBe(false);
  });
  it(':989 genesis: handled (the build is cancelled, or back to the board)', () => {
    expect(at({ screen: 'genesis' })).toBe(false);
  });
  it(':990 onboarding past its first step: handled, one step back; on its first step the app leaves', () => {
    expect(at({ screen: 'onb', onbStep: 1 })).toBe(false);
    expect(at({ screen: 'onb', onbStep: 0 })).toBe(true);
  });
  it(':991 the board in "ואיך עכשיו?": handled, it cancels', () => {
    expect(at({ screen: 'session', afterMode: true })).toBe(false);
  });
  it(':992-:993 a screen with a back or a parent: handled', () => {
    for (const screen of ['playing', 'body', 'archive', 'you', 'receipt', 'music', 'doc', 'signin', 'email'] as const) expect(at({ screen })).toBe(false);
  });
  it(':994 the board, and the gates, with nothing open: the app goes to the background', () => {
    for (const screen of ['session', 'splash', 'age', 'blocked', 'applock', 'remote', 'termsno', 'delpend'] as const) expect(at({ screen })).toBe(true);
  });
});
