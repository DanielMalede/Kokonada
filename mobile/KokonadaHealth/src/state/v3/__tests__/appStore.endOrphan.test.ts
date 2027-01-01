// RA-31: ending the set left playing before (endOrphan) on the owner's phone answered "couldn't end" again and again,
// and an app restart fixed it. Every refusal is not the same: the server saying the set no longer plays is the end
// done; a lost answer is not a refusal; and after any other refusal the server's own word (H-03) decides whether
// there is still a set to end. Over the stateful fake server, whose set_end answers the way setEngine.end does.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { setKey } from '../accountKeys';

const flush = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

/** A set left playing by a killed app, and a new store on the same phone and account that offers to end it. */
async function orphaned() {
  const local = new FakeLocal();
  const srv = new FakeServer();
  srv.consent.grantId = 'gA';
  const a = await accountHarness({ srv, local, signedIn: 'uA' });
  a.s().tapPlate({ x: 0.2, y: 0.3 });
  await a.s().makeSet();
  await flush();
  const setId = a.s().set.setId!;
  const b = await accountHarness({ srv, local, signedIn: 'uA' });
  await flush();
  expect(b.s().orphanSet).toBe(setId);
  return { srv, local, b, setId };
}

describe('RA-31: ending the set left playing', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => { warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined); });
  afterEach(() => warn.mockRestore());

  it('SET_NOT_PLAYING (the set already stopped, its replay window over) is the end done: no "couldn\'t end"', async () => {
    const { srv, local, b, setId } = await orphaned();
    srv.sets.get(setId)!.status = 'ended';
    srv.endRefuse = 'SET_NOT_PLAYING';
    const reads = srv.log.filter((l) => l.event === `GET /api/sets/${setId}`).length;
    await b.s().endOrphan();
    // RA-48: the end is done on the ack alone: no H-03 read is added, and nothing is logged as refused.
    expect(srv.log.filter((l) => l.event === `GET /api/sets/${setId}`).length).toBe(reads);
    expect(warn).not.toHaveBeenCalled();
    expect(b.s().toast?.key).not.toBe('play.noEnd');
    expect(b.s().orphanSet).toBeNull();
    expect(local.getItem(setKey('uA'))).toBeNull();
  });

  it('another refusal: H-03 is read again for that set; a set the server no longer plays is cleared', async () => {
    const { srv, b, setId } = await orphaned();
    srv.sets.get(setId)!.status = 'ended';
    srv.endRefuse = 'RATE_LIMITED';
    await b.s().endOrphan();
    expect(srv.log.filter((l) => l.event === `GET /api/sets/${setId}`).length).toBeGreaterThanOrEqual(2);
    expect(b.s().orphanSet).toBeNull();
  });

  it('another refusal while the server still plays it: the end button stays and "couldn\'t end" is said', async () => {
    const { srv, b, setId } = await orphaned();
    srv.endRefuse = 'RATE_LIMITED';
    await b.s().endOrphan();
    expect(b.s().orphanSet).toBe(setId);
    expect(b.s().toast?.key).toBe('play.noEnd');
  });

  it('RA-38: SET_NOT_FOUND (the server holds no such set) is the end done', async () => {
    const { srv, local, b, setId } = await orphaned();
    srv.sets.delete(setId);
    const reads = srv.log.filter((l) => l.event === `GET /api/sets/${setId}`).length;
    await b.s().endOrphan();
    expect(srv.log.filter((l) => l.event === `GET /api/sets/${setId}`).length).toBe(reads); // RA-48
    expect(warn).not.toHaveBeenCalled();
    expect(b.s().toast?.key).not.toBe('play.noEnd');
    expect(b.s().orphanSet).toBeNull();
    expect(local.getItem(setKey('uA'))).toBeNull();
  });

  it('RA-38: another refusal, and H-03 answers its typed 404 NOT_FOUND: the mark is cleared', async () => {
    const { srv, b, setId } = await orphaned();
    srv.endRefuse = 'RATE_LIMITED';
    srv.sets.delete(setId);
    await b.s().endOrphan();
    expect(srv.log.filter((l) => l.event === `GET /api/sets/${setId}`).length).toBeGreaterThanOrEqual(2);
    expect(b.s().orphanSet).toBeNull();
  });

  it('no connection: says so (not "couldn\'t end"), keeps the button, and logs only the code', async () => {
    const { srv, b, setId } = await orphaned();
    srv.online = false;
    await b.s().endOrphan();
    expect(b.s().toast?.key).toBe('play.noEndOffline');
    expect(b.s().orphanSet).toBe(setId);
    const logged = warn.mock.calls.map((c) => c.join(' ')).join('\n');
    expect(logged).toContain('DISCONNECTED');
    expect(logged).not.toContain(setId);
  });

  it('the end\'s late answer is not acted on by a store that ended meanwhile: the next store\'s set keeps its mark', async () => {
    const { srv, local, b, setId } = await orphaned();
    let release!: () => void;
    srv.holdAck.set('set_end', new Promise<void>((r) => { release = r; }));
    const ending = b.s().endOrphan();
    await flush();
    // The same account's next store (the app rebuilt it while the answer was out) starts a set of its own.
    b.s().dispose();
    const c = await accountHarness({ srv, local, signedIn: 'uA' });
    await flush();
    srv.holdAck.delete('set_end');
    srv.sets.get(setId)!.status = 'ended'; // the left set stopped on the server meanwhile (its replay window over)
    c.s().tapPlate({ x: 0.4, y: 0.6 });
    await c.s().makeSet();
    await flush();
    const mine = c.s().set.setId!;
    expect(mine).not.toBe(setId);
    expect(local.getItem(setKey('uA'))).toBe(mine);
    release();
    await ending;
    expect(local.getItem(setKey('uA'))).toBe(mine);
  });
});
