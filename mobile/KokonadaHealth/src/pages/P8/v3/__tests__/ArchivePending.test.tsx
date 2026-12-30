// P8 archive: a moment saved while offline waits on the phone. It is listed (so is not a hidden loss), opens in a
// centred dialog that says it never reached the account, and deleting it removes it from the device only
// (prototype SH.pmoment, A.pmdel; H-08 says an erasure dialog has two equal buttons and "אי אפשר לשחזר").
import React from 'react';
import { act, press, texts, byTestId, fallen } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { ArchiveScreen } from '../ArchiveScreen';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { t } from '../../../../i18n/v3/t';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);

async function waiting(n = 1) {
  const h = await harness();
  h.s().setOnline(false);
  for (let i = 0; i < n; i++) { h.s().tapPlate({ x: 0.2 + i / 10, y: 0.2 }); await h.s().saveMoment(); }
  return h;
}

describe('P8 archive: moments waiting on the phone', () => {
  it('none waiting: no pending row', async () => {
    const h = await harness();
    const r = await h.mount(<ArchiveScreen />);
    await flush();
    expect(byTestId(r.root, 'pending-row')).toHaveLength(0);
    expect(texts(r.root)).not.toContain(he('archive.pendingRow'));
  });

  it('one waiting: its own row and the line that says it uploads when the connection is back', async () => {
    const h = await waiting();
    const r = await h.mount(<ArchiveScreen />);
    await flush();
    expect(byTestId(r.root, 'pending-row')).toHaveLength(1);
    const all = texts(r.root);
    expect(all).toContain(he('archive.pendingRow'));
    expect(all).toContain(he('archive.pendingWhen'));
    expect(all).toContain(he('archive.waitingSync')); // the prototype's label over the rows (L577), not a count line
  });

  it('several waiting: the label and a row each; the list is not "empty" even when the server has nothing', async () => {
    const h = await waiting(3);
    const r = await h.mount(<ArchiveScreen />);
    await flush();
    expect(byTestId(r.root, 'pending-row')).toHaveLength(3);
    expect(texts(r.root)).toContain(he('archive.waitingSync'));
    expect(texts(r.root)).not.toContain(he('archive.empty.title'));
  });

  it('a pending row opens the dialog: two equal buttons, "אי אפשר לשחזר אותו", nothing about the server', async () => {
    const h = await waiting();
    const r = await h.mount(<PebbleRoot />);
    await flush();
    await act(() => h.s().go('archive'));
    await flush();
    await act(() => byTestId(r.root, 'pending-row')[0].props.onPress());
    expect(h.s().sheet).toMatchObject({ kind: 'pmoment' });
    const all = texts(r.root);
    expect(all).toContain(he('pm.title'));
    expect(all).toContain(he('pm.body'));
    expect(all).toContain(he('pm.cannot'));
    expect(byTestId(r.root, 'erasure-action')).toHaveLength(2);
  });

  it('delete removes it from the phone, says so, and it never uploads', async () => {
    const h = await waiting();
    const r = await h.mount(<PebbleRoot />);
    await flush();
    await act(() => h.s().go('archive'));
    await flush();
    await act(() => byTestId(r.root, 'pending-row')[0].props.onPress());
    await press(r.root, he('pm.go'));
    expect(h.s().pendingMoments).toEqual([]);
    expect(h.s().sheet).toBeNull();
    expect(texts(r.root)).toContain(he('pm.done'));
    h.s().setOnline(true);
    await flush();
    expect(h.srv.moments).toHaveLength(0);
    expect(byTestId(r.root, 'pending-row')).toHaveLength(0);
  });

  it('cancel leaves it waiting and it uploads when the connection returns', async () => {
    const h = await waiting();
    const r = await h.mount(<PebbleRoot />);
    await flush();
    await act(() => h.s().go('archive'));
    await flush();
    await act(() => byTestId(r.root, 'pending-row')[0].props.onPress());
    await press(r.root, he('common.cancel'));
    await fallen();
    expect(h.s().sheet).toBeNull();
    expect(h.s().pendingMoments).toHaveLength(1);
    h.s().setOnline(true);
    await flush();
    expect(h.srv.moments).toHaveLength(1);
  });
});

describe('P8 archive: a moment deletion the server has not received (L577 mqretry)', () => {
  const seed = (h: Awaited<ReturnType<typeof harness>>) => {
    h.srv.moments.push({
      momentId: 'owed1', kind: 'set', createdAt: new Date().toISOString(), endedAt: null, taps: [{ x: 0.2, y: 0.2 }], contextKey: 'walking', plan: null,
      answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0,
    });
    h.srv.moments.push({ ...h.srv.moments[0], momentId: 'keep1' });
  };

  it('shows the note with "try now" while the server answers a deletion with a failure, and the button sends it again', async () => {
    const h = await harness({ granted: true });
    seed(h);
    const r = await h.mount(<ArchiveScreen />);
    await flush();
    expect(byTestId(r.root, 'owed-retry')).toHaveLength(0);
    h.srv.failDelete = true;
    h.s().setOnline(false); h.srv.online = false;
    await act(() => h.s().deleteMoment('owed1'));
    h.srv.online = true; h.s().setOnline(true);
    await flush();
    expect(h.s().pendingDeletes).toHaveLength(1);
    expect(texts(r.root)).toContain(he('archive.owedDelete'));
    expect(texts(r.root)).toContain(he('archive.owedRetry'));
    await press(r.root, he('archive.owedRetry'));
    await flush();
    expect(h.s().pendingDeletes).toHaveLength(1);
    expect(texts(r.root)).toContain(he('archive.owedDelete'));
    h.srv.failDelete = false;
    await press(r.root, he('archive.owedRetry'));
    await flush();
    expect(h.s().pendingDeletes).toEqual([]);
    expect(h.srv.moments.map((m) => m.momentId)).toEqual(['keep1']);
    expect(texts(r.root)).not.toContain(he('archive.owedDelete'));
  });

  it('is not drawn while the phone is offline: nothing could be tried', async () => {
    const h = await harness({ granted: true });
    seed(h);
    const r = await h.mount(<ArchiveScreen />);
    await flush();
    h.srv.failDelete = true;
    h.s().setOnline(false); h.srv.online = false;
    await act(() => h.s().deleteMoment('owed1'));
    h.srv.online = true; h.s().setOnline(true);
    await flush();
    expect(texts(r.root)).toContain(he('archive.owedDelete'));
    await act(async () => { h.s().setOnline(false); });
    await flush();
    expect(texts(r.root)).not.toContain(he('archive.owedDelete'));
  });
});
