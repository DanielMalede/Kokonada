// B: words of your own on the context sheet (prototype L637, L1113; SH-context-04, SH-context-06, AC-field; DEC-215), over
// the real store, clients and encrypted-store shape. FakeLocal is the decrypted view of the encrypted store.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';

const tick = async (n = 6) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
const DAY = 24 * 3_600_000;
async function withConsent(local = new FakeLocal(), who: string = 'u1', srv = new FakeServer()) {
  srv.consent.grantId = 'g0';
  const h = await accountHarness({ local, signedIn: who, srv });
  return { ...h, local };
}
async function playSet(h: Awaited<ReturnType<typeof withConsent>>) {
  h.s().tapPlate({ x: 0.2, y: 0.1 });
  await h.s().makeSet();
  await tick();
  return h.s().set.momentId!;
}
const text = (h: { local: FakeLocal }) => JSON.stringify([...h.local.disk.entries()]);

describe('the field (prototype L637)', () => {
  it('without the health consent the field takes nothing (SH-context-06)', async () => {
    const h = await accountHarness({ local: new FakeLocal(), signedIn: true });
    h.s().setOwnWords('after a long day');
    expect(h.s().ownWords.read()).toBe('');
  });

  it('a set made with words keeps them with its moment, and the field is empty for the next one', async () => {
    const h = await withConsent();
    h.s().setOwnWords('after a long day');
    const id = await playSet(h);
    expect(h.s().ownWords.read()).toBe('');
    await h.s().openMoment(id);
    expect([h.s().momentWords?.words.read(), h.s().momentWords?.daysLeft]).toEqual(['after a long day', 30]);
  });

  it('nothing sent to the server holds them, and the state serialises without them', async () => {
    const h = await withConsent();
    h.s().setOwnWords('kn-canary words');
    expect(JSON.stringify(h.store.getState())).not.toContain('kn-canary');
    await playSet(h);
    h.s().setOwnWords('kn-canary two');
    h.s().tapPlate({ x: 0, y: 0 });
    await h.s().saveMoment();
    expect(JSON.stringify(h.srv.log)).not.toContain('kn-canary');
  });

  it('a failed build keeps the words in the field', async () => {
    const h = await withConsent();
    h.srv.opts.failBuild = 'GENERIC';
    h.s().setOwnWords('kept');
    h.s().tapPlate({ x: 0.2, y: 0.1 });
    await h.s().makeSet(); await tick();
    expect(h.s().ownWords.read()).toBe('kept');
  });

  it('a repeat of the last set takes no new words: they wait for the board\'s own set', async () => {
    const h = await withConsent();
    await playSet(h);
    await h.s().endSet('user_stopped');
    h.s().setOwnWords('for the next one');
    await h.s().playLastSet(); await tick();
    expect(h.s().ownWords.read()).toBe('for the next one');
  });

  it('no space on the phone: the words stay in the field instead of vanishing', async () => {
    const h = await withConsent();
    h.s().setOwnWords('kept');
    h.local.full = true;
    await playSet(h);
    expect(h.s().ownWords.read()).toBe('kept');
  });
});

describe('a note saved without music', () => {
  it('online the words go with the moment id; offline with the note, and follow it when it uploads', async () => {
    const h = await withConsent();
    h.s().tapPlate({ x: 0, y: 0.3 }); h.s().setOwnWords('online words');
    await h.s().saveMoment();
    await h.s().openMoment(h.srv.moments[0].momentId);
    expect(h.s().momentWords?.words.read()).toBe('online words');
    h.s().setOnline(false); h.srv.online = false;
    h.s().tapPlate({ x: 0, y: 0.3 }); h.s().setOwnWords('offline words');
    await h.s().saveMoment();
    expect(text(h)).toContain('offline words');
    h.srv.online = true; h.s().setOnline(true); await tick();
    await h.s().openMoment(h.srv.moments[0].momentId);
    expect(h.s().momentWords?.words.read()).toBe('offline words');
  });

  it('a note taken back before it uploaded takes its words with it', async () => {
    const h = await withConsent();
    h.s().setOnline(false);
    h.s().tapPlate({ x: 0, y: 0.3 }); h.s().setOwnWords('taken back');
    await h.s().saveMoment();
    h.s().deletePending(h.s().pendingMoments[0].clientId);
    expect(text(h)).not.toContain('taken back');
  });
});

describe('what erases them', () => {
  const saved = async () => {
    const h = await withConsent();
    h.s().setOwnWords('gone soon');
    const id = await playSet(h);
    expect(text(h)).toContain('gone soon');
    return { h, id };
  };

  it('deleting the moment (prototype L1251), offline too', async () => {
    const { h, id } = await saved();
    h.s().setOnline(false);
    await h.s().deleteMoment(id);
    expect(text(h)).not.toContain('gone soon');
  });

  it('a deletion the server refused keeps them with the moment that is still there', async () => {
    const { h, id } = await saved();
    h.srv.failDelete = true;
    expect(await h.s().deleteMoment(id)).toBe('failed');
    expect(text(h)).toContain('gone soon');
  });

  it('signing out (prototype L932, logout.body), the unsaved field too', async () => {
    const { h } = await saved();
    h.s().setOwnWords('typed after');
    await h.s().signOut();
    expect(text(h)).not.toContain('gone soon');
    expect(h.s().ownWords.read()).toBe('');
  });

  it.each(['other_phone', 'account_deleted'] as const)('a remote end: %s (remote.out.body)', async (reason) => {
    const { h } = await saved();
    h.srv.push('auth_revoked', { v: 3, reason }); await tick();
    expect(text(h)).not.toContain('gone soon');
  });

  it('deleting the account', async () => {
    const { h } = await saved();
    h.lock.can = 'ok';
    expect(await h.s().deleteAccount()).toBe('done');
    expect(text(h)).not.toContain('gone soon');
  });

  it('another account opening the app on this phone', async () => {
    const { h } = await saved();
    h.store.getState().dispose();
    const b = await withConsent(h.local, 'u2');
    expect(text(b)).not.toContain('gone soon');
  });

  it('30 days', async () => {
    const { h, id } = await saved();
    h.account.clock += 30 * DAY;
    await h.s().openMoment(id);
    expect(h.s().momentWords).toBeNull();
    expect(text(h)).not.toContain('gone soon');
  });

  it('30 days with the app only left and opened again: coming back erases them, with no moment opened', async () => {
    const { h } = await saved();
    h.fg.leave();
    h.account.clock += 30 * DAY - 1; h.fg.back();
    expect(text(h)).toContain('gone soon');
    h.fg.leave();
    h.account.clock += 1; h.fg.back();
    expect(text(h)).not.toContain('gone soon');
  });

  it('a withdrawal closes the field and drops what was not saved; saved words stay their 30 days (prototype L657, DEC-118)', async () => {
    const { h, id } = await saved();
    h.s().setOwnWords('not saved yet');
    await h.s().withdrawConsent();
    h.s().setOwnWords('refused');
    expect(h.s().ownWords.read()).toBe('');
    await h.s().openMoment(id);
    expect(h.s().momentWords?.words.read()).toBe('gone soon');
  });

  it('a withdrawal while a set is being built: the words typed for it are not saved', async () => {
    const h = await withConsent();
    h.s().setOwnWords('typed before');
    h.s().tapPlate({ x: 0.2, y: 0.1 });
    const build = h.s().makeSet();
    await h.s().withdrawConsent();
    await build; await tick();
    expect(text(h)).not.toContain('typed before');
  });
});

describe('the export file (prototype L677)', () => {
  it('the words are handed only to the phone\'s own file writer, never to the export request', async () => {
    const h = await withConsent();
    h.s().setOwnWords('in the file');
    const id = await playSet(h);
    h.lock.can = 'ok';
    expect(await h.s().exportAll()).toBe('ready');
    await h.s().saveExport();
    expect(h.phone.exportWords).toEqual([{ momentId: id, text: 'in the file' }]);
    await h.s().shareExport();
    expect(h.phone.exportWords).toEqual([{ momentId: id, text: 'in the file' }]);
    expect(JSON.stringify(h.srv.log)).not.toContain('in the file');
  });
});
