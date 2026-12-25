// UI-1155 (audit row 28, prototype mdelc L653, MDSW L1401): a deletion that failed is a dialog of its own, the title "המחיקה לא הושלמה." and its one sentence
// with "לנסות שוב", without the list of what goes, the forget switch or the "cannot be restored" line; and a moment whose details are already gone (older than
// the details' 30 days) is asked about without the forget switch, as the prototype's `a.exp` does.
import React from 'react';
import { act, press, texts, byTestId, button } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { useApp } from '../../../../app/AppContext';
import { ArchiveScreen, MomentSheet } from '../ArchiveScreen';
import { t } from '../../../../i18n/v3/t';
import type { MomentDetail } from '../../../../net/wire';

const he = (k: Parameters<typeof t>[0]) => t(k, 'he');
const DAY = 86_400_000;
const moment = (id: string, msAgo: number): MomentDetail & { learnRows: number } => ({
  momentId: id, kind: 'set', createdAt: new Date(Date.now() - msAgo).toISOString(), endedAt: null, taps: [{ x: 0.2, y: 0.2 }], contextKey: 'walking', plan: null,
  answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0,
});

function WithLayer() {
  const sheet = useApp((s) => s.sheet);
  return (<><ArchiveScreen />{sheet?.kind === 'moment' ? <MomentSheet momentId={sheet.momentId} /> : null}</>);
}

async function askToDelete(msAgo: number, failDelete = false) {
  const h = await harness({ granted: true });
  h.srv.moments.push(moment('m1', msAgo));
  h.srv.failDelete = failDelete;
  const r = await h.mount(<WithLayer />);
  await flush();
  await act(() => byTestId(r.root, 'moment-row')[0].props.onPress());
  await flush();
  await press(r.root, he('moment.delete'));
  return { h, r };
}

describe('deleting a moment: the question and its failure', () => {
  it('a moment of today asks with the forget switch', async () => {
    const { r } = await askToDelete(0);
    expect(texts(r.root)).toContain(he('mdel.title'));
    expect(byTestId(r.root, 'mdel-forget')).not.toHaveLength(0);
  });

  it('a moment older than the details\' 30 days has no forget switch: nothing was learned from it that is still kept (L653 `a.exp`)', async () => {
    const { r } = await askToDelete(40 * DAY);
    expect(texts(r.root)).toContain(he('mdel.title'));
    expect(byTestId(r.root, 'mdel-forget')).toHaveLength(0);
  });

  it('after a failure and "cancel", delete asks the whole question again (RA-B28)', async () => {
    const { h, r } = await askToDelete(0, true);
    await press(r.root, he('mdel.go'));
    await flush();
    await press(r.root, he('common.cancel'));
    await press(r.root, he('moment.delete'));
    const all = texts(r.root);
    expect(all).toContain(he('mdel.title'));
    expect(all).toContain(he('mdel.cannot'));
    expect(all).not.toContain(he('mdel.failed'));
    expect(byTestId(r.root, 'mdel-forget')).not.toHaveLength(0);
    expect(h.srv.moments).toHaveLength(1);
  });

  it('a failed deletion is its own dialog: its title and sentence, a way to try again, and none of the question\'s list, switch or "cannot be restored"', async () => {
    const { h, r } = await askToDelete(0, true);
    await press(r.root, he('mdel.go'));
    await flush();
    const all = texts(r.root);
    expect(all).toContain(he('mdel.failed'));
    expect(all).toContain(he('mdel.failedSub'));
    expect(all).not.toContain(he('mdel.title'));
    expect(all).not.toContain(he('mdel.cannot'));
    expect(byTestId(r.root, 'mdel-forget')).toHaveLength(0);
    expect(byTestId(r.root, 'erasure-action').map((b) => b.props.accessibilityLabel)).toEqual([he('common.cancel'), he('common.tryAgain')]);
    expect(button(r.root, he('common.tryAgain')).props.onPress).toBeDefined();
    expect(h.srv.moments).toHaveLength(1);
  });

  it('trying again after the server is back deletes it', async () => {
    const { h, r } = await askToDelete(0, true);
    await press(r.root, he('mdel.go'));
    await flush();
    h.srv.failDelete = false;
    await press(r.root, he('common.tryAgain'));
    await flush();
    expect(h.srv.moments).toHaveLength(0);
  });
});
