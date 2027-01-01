// The root's offline bar (prototype :693): one bar for the whole app while there is no connection, never on the splash, with
// the words of the screen under it: plain on a legal screen and on "אישי", "you need the internet" on an entry screen, and on
// the rest what happens to new points, by whether Spotify is connected.
import { offlineLineOf } from '../offlineBar';
import { t, type StrKey } from '../../../i18n/v3/t';
import type { Screen } from '../../../state/v3/appStore';

const he = (screen: Screen, spotifyOk = true) => { const k = offlineLineOf(screen, spotifyOk); return k === null ? null : t(k as StrKey, 'he'); };

describe('the offline bar says what the screen under it can do', () => {
  it('none on the splash', () => {
    expect(he('splash')).toBeNull();
  });
  it.each(['vault', 'about', 'lock', 'doc', 'delpend', 'notif', 'applock', 'you'] as Screen[])('%s: "אין חיבור כרגע."', (s) => {
    expect(he(s)).toBe('אין חיבור כרגע.');
  });
  it.each(['onb', 'age', 'blocked', 'signin', 'email', 'connect', 'consent', 'hcentry'] as Screen[])('%s: the internet is needed', (s) => {
    expect(he(s)).toBe('אין חיבור. כדי להמשיך צריך אינטרנט.');
  });
  it.each(['session', 'genesis', 'playing', 'archive', 'body', 'learned', 'receipt', 'music'] as Screen[])('%s: new points by Spotify', (s) => {
    expect(he(s, true)).toBe('אין חיבור. נקודות חדשות יישמרו כשהחיבור יחזור.');
    expect(he(s, false)).toBe('אין חיבור. נקודות חדשות נשמרות במכשיר ויעלו כשהחיבור יחזור.');
  });
});
