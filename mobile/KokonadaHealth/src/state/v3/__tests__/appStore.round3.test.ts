// Design round 3: the behaviour the prototype has behind its screens (docs/build-plan/prototype.html; the line is in each name).
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { FakeServer } from './__fixtures__/fakeServer';
import { momentFacts } from '../momentFacts';
import { stylesView } from '../planDraft';
import { bodyReading, LIVE_FRESH_MS } from '../bodyReading';
import { coachStep, greetingKey, lastSetOf, lineOf, pillOf } from '../boardHeader';
import { surfaceMoodOf } from '../../../navigation/v3/surface';

const tick = async (n = 6) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
const harness = async (o: Parameters<typeof accountHarness>[0] = {}) => {
  const local = new FakeLocal();
  const device = new FakeDevice();
  const h = await accountHarness({ local, device, signedIn: true, ...o });
  await tick();
  h.s().go('session');
  return { ...h, local, device };
};
type H = Awaited<ReturnType<typeof harness>>;
const play = async (h: H) => {
  h.s().tapPlate({ x: 0.4, y: -0.2 }); h.s().setContext('walking');
  await h.s().makeSet(); await tick();
  return h.s().set.momentId!;
};
const down = (h: H, how: 'offline' | 'server') => { if (how === 'offline') h.s().setOnline(false); else h.s().setServerDown(true); };

describe('C · a new set from this moment (L814, AC-retune, SH-moment-03)', () => {
  it('the moment\'s points and context are on the board, the direction and the one-time styles are back to default, the toast, the board', async () => {
    const h = await harness();
    const id = await play(h);
    h.srv.moments[0].contextKey = 'walking';
    await h.s().endSet('user_stopped');
    h.s().newSet(); h.s().clear(); h.s().setContext(null);
    await h.s().editPlan((p) => ({ persistent: { ...p.persistent, dir: 'calm' as never }, planVersion: p.planVersion, oneShot: { ...p.oneShot, styles: ['jazz'] } }));
    await h.s().openMoment(id);
    expect(await h.s().retune(id)).toBe('ok');
    expect([h.s().taps, h.s().contextKey, h.s().screen, h.s().sheet]).toEqual([[{ x: 0.4, y: -0.2 }], 'walking', 'session', null]);
    expect([h.srv.nextPlan.persistent.dir, h.srv.nextPlan.oneShot.styles]).toEqual(['auto', null]);
    expect(h.s().toast?.key).toBe('moment.retuned');
  });

  it('a moment with no points makes no set and changes nothing', async () => {
    const h = await harness();
    const id = await play(h);
    h.srv.moments[0].taps = [];
    await h.s().openMoment(id);
    h.s().clear(); h.s().tapPlate({ x: 0, y: 1 });
    expect(await h.s().retune(id)).toBe('no_points');
    expect(h.s().taps).toEqual([{ x: 0, y: 1 }]);
  });

  it('the direction could not be reset: the board is filled and nothing claims the direction went back', async () => {
    const h = await harness();
    const id = await play(h);
    await h.s().endSet('user_stopped'); h.s().newSet();
    await h.s().editPlan((p) => ({ ...p, persistent: { ...p.persistent, dir: 'calm' as never } }));
    await h.s().openMoment(id);
    h.srv.online = false;
    expect(await h.s().retune(id)).toBe('ok');
    expect(h.s().taps).toHaveLength(1);
    expect(h.s().toast?.key).toBe('plan.notSaved');
  });
});

describe('D · changing the fit answer from the moment sheet (L1311, AC-fitedit)', () => {
  it('"yes" saves at once; the sheet and the list show the new answer; the end-of-set point stays', async () => {
    const h = await harness();
    const id = await play(h);
    h.srv.moments[0].answers = { fit: 'no', reasons: ['too_soft'], howNow: { x: 0.1, y: 0.2 } };
    await h.s().loadMoments(); await h.s().openMoment(id);
    h.s().fitEditOpen(id);
    expect(h.s().fitEdit).toEqual({ momentId: id, fit: null, reasons: [], saving: false });
    await h.s().fitEditPick('yes');
    expect(h.srv.moments[0].answers).toEqual({ fit: 'yes', reasons: [], howNow: { x: 0.1, y: 0.2 } });
    expect([h.s().momentDetail?.answers.fit, h.s().moments.items[0].answers.fit, h.s().fitEdit]).toEqual(['yes', 'yes', null]);
    expect(h.s().toast?.key).toBe('end.savedLearn');
  });

  it('"no" asks why first; a reason that teaches says the next set takes it, "not the style" only that it is kept (L1308)', async () => {
    const h = await harness();
    const id = await play(h);
    await h.s().openMoment(id);
    h.s().fitEditOpen(id);
    await h.s().fitEditPick('no');
    expect(h.srv.moments[0].answers.fit).toBeNull();
    h.s().fitEditReason('not_style');
    await h.s().fitEditSave();
    expect([h.srv.moments[0].answers.reasons, h.s().toast?.key]).toEqual([['not_style'], 'end.savedMoment']);
    h.s().fitEditOpen(id); await h.s().fitEditPick('partial'); h.s().fitEditReason('too_lively'); await h.s().fitEditSave();
    expect(h.s().toast?.key).toBe('end.savedLearn');
  });

  it('a set the person kept out of learning can still be answered (H-07 volunteered)', async () => {
    const h = await harness();
    const id = await play(h);
    h.srv.moments[0].plan!.noLearn = true;
    await h.s().openMoment(id); h.s().fitEditOpen(id);
    await h.s().fitEditPick('yes');
    expect([h.srv.moments[0].answers.fit, h.s().toast?.key]).toEqual(['yes', 'end.savedMoment']);
  });

  it.each(['offline', 'refused'] as const)('%s: says it was not saved, keeps the old answer and the choice to try again', async (how) => {
    const h = await harness();
    const id = await play(h);
    await h.s().openMoment(id); h.s().fitEditOpen(id);
    if (how === 'offline') { h.srv.online = false; } else h.srv.failAnswers = true;
    await h.s().fitEditPick('yes');
    expect([h.s().toast?.key, h.s().fitEdit?.fit, h.s().fitEdit?.saving, h.s().momentDetail?.answers.fit]).toEqual(['end.notSaved', 'yes', false, null]);
  });
});

describe('E · what the moment sheet needs (SH-moment-01, 08, 09)', () => {
  it('ready, gone (L430 GONE) and error are three states', async () => {
    const h = await harness();
    const id = await play(h);
    await h.s().openMoment(id);
    expect(h.s().momentView).toBe('ready');
    await h.s().openMoment('m-none');
    expect(h.s().momentView).toBe('gone');
    h.srv.online = false;
    await h.s().openMoment(id);
    expect(h.s().momentView).toBe('error');
  });
  it('the facts: the word from the points, the start and end points, the answer, and "expired" at 30 days (L1112)', () => {
    const at = Date.parse('2026-12-01T10:00:00Z');
    const m = { momentId: 'm', kind: 'set', createdAt: '2026-12-01T10:00:00Z', endedAt: null, taps: [{ x: 0.7, y: 0.6 }], contextKey: 'running', plan: null, answers: { fit: 'partial', reasons: ['too_soft'], howNow: { x: 0, y: 0 } } } as never;
    const f = momentFacts(m, at + 30 * 86_400_000 - 1);
    expect(f).toMatchObject({ start: [{ x: 0.7, y: 0.6 }], end: { x: 0, y: 0 }, fit: 'partial', contextKey: 'running', hasPoints: true, expired: false });
    expect(f.moodKey).toBeTruthy();
    expect(momentFacts(m, at + 30 * 86_400_000).expired).toBe(true);
  });
});

describe('F · the Spotify wait (L821, SH-spotify-04)', () => {
  it.each(['closeSheet', 'back'] as const)('%s on the waiting sheet cancels the wait and says so', async (how) => {
    const h = await harness();
    h.device.sp.status = 'not_connected'; h.device.holdSpotify = true;
    h.s().spotifyOpen();
    const go = h.s().spotifyGo(); await tick();
    h.s()[how]();
    h.device.answerSpotify('connected'); await go;
    expect([h.s().sheet, h.s().device.spotifyFlow, h.s().toast?.key, h.device.spCancelled]).toEqual([null, 'idle', 'spotify.cancelled', 1]);
  });
  it('before the wait it only closes', async () => {
    const h = await harness();
    h.s().spotifyOpen(); h.s().closeSheet();
    expect([h.s().sheet, h.s().toast]).toEqual([null, null]);
  });
});

describe('G · a withdrawal made elsewhere (L1011, SH-remotewd-01, AC-remotewdok)', () => {
  const granted = async () => { const srv = new FakeServer(); srv.consent.grantId = 'g0'; const h = await harness({ srv }); h.device.hc.granted = 'all'; await h.s().loadDevice(); return h; };
  it('the notice opens, reading stops here and Health Connect is asked to close; "got it" closes it; Android\'s back does not', async () => {
    const h = await granted();
    h.live.read(70);
    h.srv.push('consent_withdrawn', { v: 3, grantId: 'g0', at: 'x' }); await tick();
    expect([h.s().sheet, h.s().grantId, h.s().liveHr]).toEqual([{ kind: 'remotewd' }, null, null]);
    expect([h.device.hc.disconnected, h.s().device.hcGrant]).toEqual([1, 'none']);
    h.s().back();
    expect(h.s().sheet).toEqual({ kind: 'remotewd' });
    h.s().closeSheet();
    expect(h.s().sheet).toBeNull();
  });
  it('the echo of this phone\'s own withdrawal opens nothing', async () => {
    const h = await granted();
    await h.s().withdrawConsent(); await tick();
    expect(h.s().sheet).toBeNull();
  });
});

describe('H · styles for good (L1277-L1283, SH-genres-01, AC-glike, AC-gno)', () => {
  it('each list holds three; a style chosen in one is closed in the other; the choice is on the server for the next set', async () => {
    const h = await harness();
    for (const k of ['jazz', 'rock', 'pop', 'folk'] as const) await h.s().likeStyle(k);
    expect(h.srv.nextPlan.persistent.styles).toEqual(['jazz', 'rock', 'pop']);
    expect(await h.s().excludeStyle('jazz')).toBe('ok');
    expect(h.srv.nextPlan.persistent).toMatchObject({ styles: ['jazz', 'rock', 'pop'], excludeStyles: [] });
    await h.s().excludeStyle('metal');
    const v = Object.fromEntries(stylesView(h.s().nextPlan).map((r) => [r.key, r]));
    expect(v.jazz).toEqual({ key: 'jazz', liked: true, excluded: false, likeDisabled: false, excludeDisabled: true });
    expect(v.metal).toEqual({ key: 'metal', liked: false, excluded: true, likeDisabled: true, excludeDisabled: false });
    expect(v.folk).toMatchObject({ likeDisabled: true, excludeDisabled: false });
    await h.s().likeStyle('jazz');
    expect(h.srv.nextPlan.persistent.styles).toEqual(['rock', 'pop']);
  });
  it('a full list writes nothing, and a refused write is said', async () => {
    const h = await harness();
    for (const k of ['jazz', 'rock', 'pop'] as const) await h.s().likeStyle(k);
    const puts = h.srv.log.length;
    expect(await h.s().likeStyle('folk')).toBe('ok');
    expect(h.srv.log.length).toBe(puts);
    h.srv.online = false;
    expect(await h.s().excludeStyle('folk')).toBe('error');
  });
});

describe('J · language (L1048, L1072)', () => {
  it.each([['he_IL', 'he'], ['iw-IL', 'he'], ['en_US', 'en'], ['fr-FR', 'en']] as const)('"like the phone" on a %s phone is %s', async (sys, lang) => {
    const h = await harness({ systemLang: sys });
    expect([h.s().langChoice, h.s().lang]).toEqual(['sys', lang]);
  });
  it('a choice closes the sheet and is kept for the next start', async () => {
    const h = await harness({ systemLang: 'he_IL' });
    h.s().openSheet({ kind: 'lang' });
    h.s().chooseLang('en');
    expect([h.s().lang, h.s().langChoice, h.s().sheet]).toEqual(['en', 'en', null]);
    const b = await accountHarness({ local: h.local, signedIn: true, systemLang: 'he_IL' });
    expect([b.s().lang, b.s().langChoice]).toEqual(['en', 'en']);
    b.s().chooseLang('sys');
    expect(b.s().lang).toBe('he');
  });
  it('during a set another choice is refused with the toast; the same one is not; after the end it is taken', async () => {
    const h = await harness({ systemLang: 'he_IL' });
    await play(h);
    h.s().chooseLang('en');
    expect([h.s().lang, h.s().toast?.key]).toEqual(['he', 'lang.afterSet']);
    await h.s().endSet('user_stopped');
    h.s().chooseLang('en');
    expect(h.s().lang).toBe('en');
  });
});

describe('K · the toasts the prototype raises', () => {
  it.each([['offline', 'last.offline'], ['server', 'last.server']] as const)('the last set, %s: said, and nothing is built (L1367)', async (how, key) => {
    const h = await harness();
    await play(h); await h.s().endSet('user_stopped'); h.s().newSet();
    const n = h.srv.log.filter((l) => l.event === 'set_start').length;
    down(h, how);
    await h.s().playLastSet();
    expect([h.s().toast?.key, h.s().screen, h.srv.log.filter((l) => l.event === 'set_start').length]).toEqual([key, 'session', n]);
  });
  it('next while offline says where the song comes from (L1295); online the usual line', async () => {
    const h = await harness();
    await play(h);
    await h.s().next();
    expect(h.s().toast?.key).toBe('play.skipToast');
    down(h, 'offline');
    await h.s().next();
    expect([h.s().toast?.key, h.player.index]).toEqual(['play.skipOffline', 2]);
  });
  it('no space on the phone while the moment has to wait: said, the points stay; trying again (L913, L1369)', async () => {
    const h = await harness();
    down(h, 'offline'); h.local.full = true;
    h.s().tapPlate({ x: 0.1, y: 0.1 });
    await h.s().saveMoment();
    expect([h.s().toast?.key, h.s().taps.length, h.s().saveBlocked, h.s().pendingMoments]).toEqual(['save.noSpace', 1, true, []]);
    await h.s().retrySave();
    expect([h.s().toast?.key, h.s().saveBlocked]).toEqual(['save.stillNoSpace', true]);
    h.local.full = false;
    await h.s().retrySave();
    expect([h.s().toast?.key, h.s().taps, h.s().saveBlocked, h.s().pendingMoments.length]).toEqual(['save.done', [], false, 1]);
  });
  it('an owed moment deletion tried again: not yet, then done on the server too (L809)', async () => {
    const h = await harness();
    const id = await play(h); await h.s().endSet('user_stopped');
    down(h, 'offline'); h.srv.online = false;
    await h.s().deleteMoment(id);
    await h.s().retryDeletes();
    expect(h.s().toast?.key).toBe('mdel.notYet');
    h.srv.online = true; h.s().setOnline(true);
    await h.s().retryDeletes();
    expect([h.s().toast?.key, h.s().pendingDeletes]).toEqual(['mdel.serverToo', []]);
  });
  it('leaving "how is it now?" says the point was not saved (L1314)', async () => {
    const h = await harness();
    await play(h); await h.s().endSet('user_stopped');
    h.s().startAfter(); h.s().tapPlate({ x: 1, y: 1 });
    h.s().cancelAfterMode();
    expect([h.s().toast?.key, h.s().screen, h.s().afterMode, h.s().taps]).toEqual(['toast.afterCancelled', 'playing', false, [{ x: 0.4, y: -0.2 }]]);
  });
  it('the export: ready while its sheet was closed is a toast (L817); saved; no space with its size (L1370)', async () => {
    const h = await harness();
    h.lock.can = 'ok';
    h.s().openSheet({ kind: 'exp' });
    const going = h.s().exportAll();
    h.s().closeSheet();
    await going;
    expect([h.s().toast?.key, h.s().sheet, h.s().exportView.phase]).toEqual(['exp.readyLater', null, 'ready']);
    h.s().openSheet({ kind: 'exp' });
    h.phone.exportSpace = false;
    expect(await h.s().saveExport()).toBe('no_space');
    expect(h.s().toast).toMatchObject({ key: 'exp.noSpace', vars: { size: '48 KB' } });
    h.phone.exportSpace = true;
    await h.s().saveExport();
    expect([h.s().toast?.key, h.s().sheet]).toEqual(['exp.savedWhere', null]);
  });
  it('"this was not me": offline, and done for a Google account (AC-notmego)', async () => {
    const h = await harness();
    down(h, 'offline');
    await h.s().notMe();
    expect(h.s().toast?.key).toBe('notme.offline');
    h.s().setOnline(true);
    await h.s().notMe();
    expect(h.s().toast?.key).toBe('notme.doneWeb');
  });
  it('step-up: leaving it says nothing was changed; a second code says the first is cancelled (AC-subk, AC-suresend)', async () => {
    const h = await harness();
    h.signIn({ id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: new Date(h.account.clock + 3_600_000).toISOString() });
    h.s().openSheet({ kind: 'exp' });
    await h.s().exportAll(); await tick();
    expect(h.s().toast).toBeNull();
    await h.s().sendStepUpCode();
    expect(h.s().toast?.key).toBe('su.resent');
    h.s().cancelStepUp();
    expect(h.s().toast?.key).toBe('su.nothing');
  });
  it('keeping the held data (AC-wdkeep)', async () => {
    const h = await harness();
    h.s().setWdHeld({ at: 'x', model: 'P', deleteAt: 'y' });
    h.s().keepHeldData();
    expect(h.s().toast?.key).toBe('wd.kept');
  });
});

describe('L · the playing track', () => {
  it('position and length are the player\'s own, null when it does not say; art is null when the server sends none', async () => {
    const h = await harness();
    await play(h);
    expect(h.s().tracks[0]).toEqual({ id: 't1', uri: 'spotify:track:t1', title: 'Song 1', artist: 'Artist 1', art: null });
    expect(h.s().playClock).toMatchObject({ positionMs: null, durationMs: null });
    h.player.clock = { positionMs: 12_000, durationMs: 200_000 };
    await h.s().pause();
    expect(h.s().playClock).toMatchObject({ positionMs: 12_000, durationMs: 200_000, at: h.account.clock });
  });
});

describe('L2 · the cover (BE-717)', () => {
  it('a Spotify cover URL the server sends reaches the track; a foreign host, a data URL, an absent key and null are null', async () => {
    const h = await harness();
    h.srv.opts.covers = true;
    await play(h);
    expect(h.s().tracks.map((t) => t.art)).toEqual(['https://i.scdn.co/image/ab67616d00001e02cover1', null, null, null, null]);
    expect(h.s().tracks[0]).toEqual({ id: 't1', uri: 'spotify:track:t1', title: 'Song 1', artist: 'Artist 1', art: 'https://i.scdn.co/image/ab67616d00001e02cover1' });
  });
});

describe('M · the reminder turned off from its notification (AC-remoff)', () => {
  it('is off, kept, and said', async () => {
    const h = await harness();
    await h.s().setPrefs({ reminder: true });
    await h.s().reminderOff();
    expect([h.device.stored.reminder, h.s().toast?.key]).toEqual([false, 'notif.reminderOff']);
  });
});

describe('N · the live reading (L521, L548-L556): display only', () => {
  const granted = async () => { const srv = new FakeServer(); srv.consent.grantId = 'g0'; return harness({ srv }); };
  it('null without the consent, without a source, and while a withdrawal waits', async () => {
    const h = await harness();
    h.live.read(62);
    expect([h.s().liveHr, bodyReading(h.s(), h.account.clock)]).toEqual([null, null]);
    const g = await granted();
    expect(bodyReading(g.s(), g.account.clock)).toBeNull();
    g.live.read(62);
    expect(bodyReading(g.s(), g.account.clock)).toEqual({ bpm: 62, age: 'live', ageN: 0, source: 'ble_strap', confidence: 'medium', baseline: null });
    g.s().setOnline(false);
    await g.s().withdrawConsent();
    expect([g.s().liveHr, bodyReading(g.s(), g.account.clock)]).toEqual([null, null]);
    g.live.read(63);
    expect(g.s().liveHr).toBeNull();
  });
  it('the number lives only while it is fresh; then the server\'s reading gives age and source, never a number', async () => {
    const g = await granted();
    g.live.read(62);
    const t0 = g.account.clock;
    expect(bodyReading(g.s(), t0 + LIVE_FRESH_MS)?.bpm).toBe(62);
    expect(bodyReading(g.s(), t0 + LIVE_FRESH_MS + 1)).toBeNull();
    g.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'health_connect', sampleAt: new Date(t0).toISOString() }, restingHr: null };
    await g.s().refreshPulse();
    const at = (ms: number) => { const r = bodyReading(g.s(), t0 + ms); return r && [r.bpm, r.age, r.ageN, r.confidence, r.source]; };
    expect(at(LIVE_FRESH_MS + 1)).toEqual([null, 'live', 0, 'medium', 'health_connect']);
    expect(at(120_000)).toEqual([null, 'min', 2, 'medium', 'health_connect']);
    expect(at(3 * 3_600_000)).toEqual([null, 'hours', 3, 'low', 'health_connect']);
    expect(at(26 * 3_600_000)).toEqual([null, 'old', 1, 'low', 'health_connect']);
  });
  it('the pebble\'s mood does not change with it, and nothing of it is sent', async () => {
    const g = await granted();
    const mood = () => { const s = g.s(); return surfaceMoodOf({ screen: s.screen, taps: s.taps, bodyState: s.bodyState, afterMode: s.afterMode, pulseWord: null }); };
    const before = mood();
    g.live.read(187);
    expect(mood()).toEqual(before);
    await play(g);
    expect(JSON.stringify(g.srv.log)).not.toMatch(/(?<!\d)187(?!\d)/); // the number itself: the digits of a clock time may hold them
  });
});

describe('O · the board\'s header (L431-L443, L521, L924)', () => {
  it.each([[4, 'night'], [5, 'morning'], [11, 'morning'], [12, 'noon'], [16, 'noon'], [17, 'evening'], [23, 'evening'], [0, 'night']] as const)('at %d it is %s', (h, k) => {
    expect(greetingKey(new Date(2026, 11, 23, h, 30))).toBe(k);
  });
  it('the pill and the line', async () => {
    const h = await harness();
    expect(pillOf(h.s(), h.account.clock)).toEqual({ kind: 'moodOnly' });
    const srv = new FakeServer(); srv.consent.grantId = 'g0';
    const g = await harness({ srv });
    g.device.strapNow = { name: 'HRM' }; await g.s().loadDevice();
    expect(pillOf(g.s(), g.account.clock)).toEqual({ kind: 'noReading' });
    g.live.read(62);
    expect(pillOf(g.s(), g.account.clock)).toEqual({ kind: 'live', bpm: 62 });
    expect(lineOf(g.s())).toBe('ok');
    down(g, 'server'); expect(lineOf(g.s())).toBe('server');
    down(g, 'offline'); expect(lineOf(g.s())).toBe('offline');
  });
  it('the coach: three steps on the first run, gone after "skip" and at the next start (L432, L801)', async () => {
    const h = await harness();
    expect(coachStep(h.s())).toBe(1);
    h.s().tapPlate({ x: 0, y: 0.2 });
    expect(coachStep(h.s())).toBe(2);
    h.s().coachNext();
    expect(coachStep(h.s())).toBe(3);
    h.s().openSheet({ kind: 'pick' });
    expect(coachStep(h.s())).toBeNull();
    h.s().closeSheet(); h.s().coachSkip();
    expect(coachStep(h.s())).toBeNull();
    const b = await accountHarness({ local: h.local, signedIn: true });
    b.s().go('session');
    expect(coachStep(b.s())).toBeNull();
  });
  it('the last set is this run\'s, else the newest set of the archive, and it is what "continue" plays', async () => {
    const h = await harness();
    const id = await play(h); await h.s().endSet('user_stopped');
    const b = await accountHarness({ local: h.local, signedIn: true, srv: h.srv, boot: false });
    expect(lastSetOf(b.s())).toBeNull(); // before the start has read the list
    await b.s().boot();
    await b.s().loadMoments();
    expect(lastSetOf(b.s())).toBe(id);
    await b.s().playLastSet(); await tick();
    expect(b.srv.log.filter((l) => l.event === 'set_start').at(-1)?.payload.from).toEqual({ kind: 'repeat', momentId: id });
  });
});

describe('MB-548 · the phone says whether it has a connection', () => {
  it('no connection is said as no connection, not as a server that does not answer', async () => {
    const h = await harness();
    await play(h); await h.s().endSet('user_stopped'); h.s().newSet();
    h.net.set(false);
    expect([h.s().online, lineOf(h.s())]).toEqual([false, 'offline']);
    await h.s().playLastSet();
    expect(h.s().toast?.key).toBe('last.offline');
  });
  it('what waited is sent when the connection is back; a phone that says nothing counts as connected; dispose lets go', async () => {
    const h = await harness();
    expect(h.s().online).toBe(true);
    h.net.set(false);
    h.s().tapPlate({ x: 0, y: 0.3 }); await h.s().saveMoment();
    expect(h.s().pendingMoments).toHaveLength(1);
    h.net.set(true); await tick();
    expect(h.s().pendingMoments).toEqual([]);
    h.s().dispose();
    expect(h.net.listeners()).toBe(0);
  });
});

describe('P · the server does not answer at the start', () => {
  const noServer = () => { const srv = new FakeServer(); const real = srv.http.request; let up = false; srv.http.request = ((...a: Parameters<typeof real>) => (up ? real(...a) : Promise.resolve({ ok: false, status: 503, error: 'down' }))) as typeof real; return { srv, up: () => { up = true; } }; };
  it('is down; trying again says not yet; when it answers the app goes on', async () => {
    const n = noServer();
    const h = await accountHarness({ srv: n.srv, signedIn: true, local: new FakeLocal() });
    expect(h.s().startDown).toBe('down');
    await h.s().retryStart();
    expect([h.s().startDown, h.s().toast?.key]).toEqual(['down', 'down.stillDown']);
    n.up();
    await h.s().retryStart();
    expect([h.s().startDown, h.s().serverDown, !!h.s().nextPlan]).toEqual(['no', false, true]);
  });
  it('going on without the server keeps the app usable and still marked as down', async () => {
    const h = await accountHarness({ srv: noServer().srv, signedIn: true, local: new FakeLocal() });
    h.s().continueWithoutServer();
    expect([h.s().startDown, h.s().serverDown]).toEqual(['no', true]);
  });
  // UI-1159: Android's own flag says the network has a sign-in page: that is its own screen (prototype V.down, the captive variant).
  // It is never a guess: a phone with no connection and no flag, or one that cannot tell, stays offline as before.
  it('a network with a sign-in page that gave no answer is the captive-portal down screen, and the sign-in page is not the server', async () => {
    const n = noServer();
    const h = await accountHarness({ srv: n.srv, signedIn: true, local: new FakeLocal(), boot: false });
    h.net.set(false); h.net.portal = true;
    await h.s().boot();
    expect([h.s().startDown, h.s().downKind]).toEqual(['down', 'captive']);
    n.up(); h.net.portal = false; h.net.set(true);
    for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0));
    await h.s().retryStart();
    expect([h.s().startDown, h.s().downKind, h.s().serverDown]).toEqual(['no', 'server', false]);
  });
  it('no flag, or a phone that cannot tell, is the offline line as before; a server that is down on a good connection is the server screen', async () => {
    for (const portal of [false, null]) {
      const h = await accountHarness({ srv: noServer().srv, signedIn: true, local: new FakeLocal(), boot: false });
      h.net.set(false); h.net.portal = portal;
      await h.s().boot();
      expect([portal, h.s().startDown, h.s().downKind]).toEqual([portal, 'no', 'server']);
    }
    const up = await accountHarness({ srv: noServer().srv, signedIn: true, local: new FakeLocal(), boot: false });
    up.net.set(true); up.net.portal = true; // a flag on a network the phone counts as connected is not read
    await up.s().boot();
    expect([up.s().startDown, up.s().downKind]).toEqual(['down', 'server']);
  });
  it('a phone with no connection is offline, not a server that is down', async () => {
    const srv = new FakeServer(); srv.online = false;
    const h = await accountHarness({ srv, signedIn: true, boot: false });
    h.s().setOnline(false);
    await h.s().boot();
    expect(h.s().startDown).toBe('no');
  });
});
