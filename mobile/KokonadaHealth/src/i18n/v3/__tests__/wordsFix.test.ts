// UI-1134 (the words audit): sentences that promised what the app does not do, in both languages. Each test pins one finding
// of the audit (W-nn); a sentence that comes back fails here. Where a key is left on purpose, the test names it and why.
import { STRINGS } from '../strings';

type S = { he: string; en: string; enStatus?: string };
const entries = Object.entries(STRINGS) as Array<[string, S]>;
const text = (k: keyof typeof STRINGS) => `${(STRINGS[k] as S).he}\n${(STRINGS[k] as S).en}`;
const keysWhere = (re: RegExp, except: string[] = []) => entries.filter(([k, s]) => !except.includes(k) && re.test(`${s.he}\n${s.en}`)).map(([k]) => k);

describe('W-07: the export intro shows no developer placeholder', () => {
  it('exp.intro names Health Connect and Spotify, never "[model]" or a Garmin row', () => {
    expect(text('exp.intro')).not.toMatch(/\[/);
    expect(text('exp.intro')).not.toMatch(/Garmin/);
    expect(STRINGS['exp.intro'].he).toContain('(Health Connect, Spotify)');
    expect(STRINGS['exp.intro'].en).toContain('(Health Connect, Spotify)');
  });
});

describe('W-03: the support address that is not set yet, and a copy that failed', () => {
  it('both sentences exist in both languages, drafted', () => {
    expect(STRINGS['nomail.unset']).toEqual({ he: 'כתובת התמיכה עוד לא נקבעה.', en: 'The support address is not set yet.', enStatus: 'drafted' });
    expect(STRINGS['nomail.copyFailed']).toEqual({ he: 'לא הצלחנו להעתיק.', en: "Couldn't copy.", enStatus: 'drafted' });
  });
});

describe('W-06: Garmin Connect is not named as a source the app reads (the owner dropped Garmin)', () => {
  // `bodyScr.garmin` and the source label belong to the Body screen's row for a resting heart rate a server answer can still carry:
  // that code path and its test stay; no row, tile or sheet leads there.
  it('no sentence names Garmin Connect', () => {
    expect(keysWhere(/Garmin Connect/, ['bodyScr.garmin', 'bodyScr.source.garmin_connect'])).toEqual([]);
  });
  it('the true mention stays: other apps can write into Health Connect, and a Bluetooth strap connects like any strap', () => {
    expect(STRINGS['consent.s.from.body'].he).toContain('גם נתונים שאפליקציות אחרות כותבות אליו');
    expect(STRINGS['consent.s.from.body'].en).toContain('including data that other apps write to it');
    expect(STRINGS['connect.why.body'].he).toContain('רצועת דופק של Garmin עם Bluetooth (כמו HRM-Pro)');
  });
  it('the withdrawal and the pending-withdrawal sentences name the sources that remain', () => {
    expect(STRINGS['wd.body'].he).toContain('(Health Connect והרצועה)');
    expect(STRINGS['wd.body'].en).toContain('(Health Connect and the strap)');
    expect(text('logout.pendingWd')).not.toMatch(/Garmin/);
  });
});

describe('W-02: the mail sentences are drawn only when mail can be sent (see the screens\' tests); the words stay in the file', () => {
  it('the keys are still there for the day mail exists', () => {
    for (const k of ['exp.mail', 'vault.phone.mail', 'vault.newPhone.email', 'vault.newPhone.google'] as const) expect(STRINGS[k].he.length).toBeGreaterThan(0);
  });
});

describe('W-05: the playlist "Kokonada Session" is never deleted by Kokonada, and the copy says so', () => {
  // `del.spotify` is not drawn by any screen (the audit's list of unused keys) and keeps its old text until the owner rules on it.
  it('no drawn sentence promises to remove the playlist', () => {
    expect(keysWhere(/ננסה להסיר|בניתוק ננסה|try to remove|We will try to remove/i, ['del.spotify'])).toEqual([]);
  });
  it('the disconnect dialog says the playlist stays in the person\'s Spotify and can be deleted there', () => {
    expect(STRINGS['spoff.body'].he).toContain('שמות השירים וכל מה שהגיע מ-Spotify יימחקו תוך 5 ימים. את הרשימה Kokonada Session אפשר למחוק ב-Spotify.');
    expect(STRINGS['spoff.body'].en).toContain('Track names and everything that came from Spotify will be deleted within 5 days. You can delete the Kokonada Session playlist in Spotify.');
    expect(text('spotify.intro')).not.toMatch(/ננסה|try to remove/);
  });
});

describe('W-04: there is no widget in the app', () => {
  it('no sentence mentions one', () => {
    expect(keysWhere(/ווידג|widget/i)).toEqual([]);
  });
});

describe('W-08: Hebrew and English say the same thing in the legal sentences', () => {
  it('whenever the English says "not a medical device", the Hebrew says so, and where the English names diagnosis the Hebrew does too', () => {
    const withDevice = entries.filter(([, s]) => /medical device/i.test(s.en));
    expect(withDevice.length).toBeGreaterThan(1);
    for (const [k, s] of withDevice) expect([k, /מכשיר רפואי/.test(s.he), /diagnos/i.test(s.en) ? /לאבחון/.test(s.he) : true]).toEqual([k, true, true]);
  });
  it('the policy page and the receipt carry the same Hebrew disclaimer', () => {
    const tail = 'Kokonada אינה מכשיר רפואי, ואינה מיועדת לאבחון, לטיפול, לריפוי או למניעה של מצב רפואי כלשהו.';
    expect(STRINGS['doc.s.service.body'].he.endsWith(tail)).toBe(true);
    expect(STRINGS['rcpt.s3.body'].he.endsWith(tail)).toBe(true);
  });
  it('the age consent says month and year in both languages', () => {
    expect(STRINGS['age.consent18'].en).toBe('I agree that the check result and the date I passed it are kept, and also the month and year I turn 18');
    for (const [k, s] of entries.filter(([, v]) => v.he.includes('והשנה'))) expect([k, /year/i.test(s.en)]).toEqual([k, true]);
  });
});

describe('W-14: the prototype\'s English, unless a written reason says otherwise', () => {
  // The sentences the audit found drifting. Reasons for the ones that differ on purpose are in design-r3/legal-copy.md (UI-1134):
  // ai.notice (OPEN-26, owner), consent.s.who.body (the owner's placeholders), about.medical.sub (the Play medical sentence).
  const en = (k: keyof typeof STRINGS) => (STRINGS[k] as S).en;

  it('one English word for the Hebrew "כוונון": "tuning" (the prototype), never "steering"', () => {
    expect(entries.filter(([, s]) => /\bsteering\b/i.test(s.en)).map(([k]) => k)).toEqual([]);
    for (const k of ['play.ext.call', 'play.ext.ear', 'play.ext.app', 'play.ext.out'] as const) expect(en(k)).toContain('Tuning is waiting, and heart rate is not saved during the pause.');
  });

  it('the offers say "tracks" and "By your heart rate", as the prototype does', () => {
    expect(en('offer.softer')).toBe('By your heart rate: switch to softer tracks from the next one?');
    expect(en('offer.livelier')).toBe('By your heart rate: switch to livelier tracks from the next one?');
  });

  it('a few more, word for word', () => {
    expect(en('well.none')).toBe('To play music, connect Spotify.');
    expect(en('age.now')).toBe('Now');
    expect(en('bodyScr.liveWord')).toBe('Live');
    expect(en('archive.sub.tapsHr')).toBe('Taps and heart rate');
    expect(en('gen.ready.title')).toBe('The set is ready.');
    expect(en('play.source.go')).toBe('Connect again');
    expect(en('termschg.done')).toBe('New wording accepted.');
    expect(en('aireport.sent')).toBe('Report sent. Thank you.');
    expect(en('mdel.willDelete')).toBe('Deleted from the account and the device');
    expect(en('back.synced')).toBe('The connection is back. Everything is in sync.');
  });
});
