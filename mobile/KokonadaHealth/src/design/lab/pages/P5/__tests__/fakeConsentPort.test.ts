// The lab's port-level fake (charter §8): consent records with real semantics behind P5's modal port, the four
// confirmations of the compensating call, the owed flag written before the send, and no grant while capture is off.

import { createFakeConsentPort } from '../fakeConsentPort';

describe('fakeConsentPort', () => {
  it('presents with the first read, and a current grant presents nothing', async () => {
    const none = createFakeConsentPort({ captureApproved: false });
    await expect(none.open('connectHealth')).resolves.toBe(true);
    expect(none.modal.current()).toMatchObject({ intent: 'connectHealth', initial: { ok: true, granted: false } });
    const granted = createFakeConsentPort({ captureApproved: false, records: [{ kind: 'grant', version: 1 }] });
    await expect(granted.open('connectHealth')).resolves.toBe(false);
  });

  it('records no grant while capture is off', async () => {
    const f = createFakeConsentPort({ captureApproved: false });
    await expect(f.modal.grant({ requestId: 'r1', intent: 'connectHealth', locale: 'en' })).resolves.toBe('conflict');
    expect(f.state.records).toEqual([]);
  });

  it('an ambiguous grant is recorded but its answer lost', async () => {
    const f = createFakeConsentPort({ captureApproved: true });
    f.state.dropGrantAnswer = true;
    await expect(f.modal.grant({ requestId: 'r1', intent: 'connectHealth', locale: 'en' })).resolves.toBe('failed');
    expect(f.state.records).toEqual([{ kind: 'grant', requestId: 'r1', version: 1 }]);
  });

  it('the compensating call answers the four confirmations in C-P5-6 order', async () => {
    const f = createFakeConsentPort({ captureApproved: true, records: [{ kind: 'grant', requestId: 'r1', version: 1 }] });
    await expect(f.modal.compensate('r1')).resolves.toBe('compensated');
    await expect(f.modal.compensate('r1')).resolves.toBe('alreadyWithdrawn');
    await expect(f.modal.compensate('nope')).resolves.toBe('notRecorded');
    const s = createFakeConsentPort({ captureApproved: true, records: [{ kind: 'grant', requestId: 'r1', version: 1 }, { kind: 'grant', requestId: 'r2', version: 1 }] });
    await expect(s.modal.compensate('r1')).resolves.toBe('superseded');
    expect(s.state.records).toHaveLength(2);
  });

  it('the owed flag is written before the send and stays on a failure; a later read settles it first', async () => {
    const f = createFakeConsentPort({ captureApproved: true, records: [{ kind: 'grant', requestId: 'r1', version: 1 }] });
    f.state.down = true;
    await expect(f.modal.compensate('r1')).resolves.toBe('failed');
    expect(f.state.owed).toBe('r1');
    await expect(f.modal.read()).resolves.toEqual({ ok: false });
    f.state.down = false;
    await expect(f.modal.read()).resolves.toMatchObject({ ok: true, granted: false });
    expect(f.state.owed).toBeNull();
  });

  it('settle records the outcome once, for the presented request only', async () => {
    const f = createFakeConsentPort({ captureApproved: false });
    await f.open('connectHealth');
    f.modal.settle('other', 'proceed');
    f.modal.settle(f.modal.current()!.requestId, 'unavailable');
    expect(f.state.outcomes).toEqual(['unavailable']);
    expect(f.modal.current()).toBeNull();
  });
});
