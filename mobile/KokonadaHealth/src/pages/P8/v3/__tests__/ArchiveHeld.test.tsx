// What the phone already holds is never hidden by a failed refresh (resilience C-5): moments on the list, moments waiting to be sent and a
// deletion not yet delivered stay on the screen, with a small error line and its retry; the full error screen is for a phone that holds
// nothing. And the list does not replay its entrance when the load state turns over (C-11): its key is the kind of content and the tab.
import React from 'react';
import { act, byTestId, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { EnterView } from '../../../../design/pg/motion/Enter';
import { ArchiveScreen } from '../ArchiveScreen';
import { t } from '../../../../i18n/v3/t';
import type { MomentDetail } from '../../../../net/wire';

const he = (k: Parameters<typeof t>[0]) => t(k, 'he');
const any = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const seed = (id: string): MomentDetail & { learnRows: number } => ({
  momentId: id, kind: 'set', createdAt: new Date(Date.now() - 3_600_000).toISOString(), endedAt: null, taps: [{ x: 0.2, y: 0.2 }], contextKey: 'walking', plan: null,
  answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0,
});
const setMoments = (h: Awaited<ReturnType<typeof harness>>, patch: object) => act(async () => { h.store.setState({ moments: { ...h.s().moments, ...patch } } as never); });

describe('archive: a failed refresh keeps what the phone holds', () => {
  it('error with a held moment and a waiting one: both are drawn, with a small error line and its retry, not the full error screen', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed('m1'));
    const r = await h.mount(<ArchiveScreen />);
    await flush();
    await act(async () => { h.store.setState({ pendingMoments: [{ clientId: 'p1', taps: [{ x: 0.1, y: 0.2 }], contextKey: null }] } as never); });
    await setMoments(h, { state: 'error' });
    expect(byTestId(r.root, 'moment-row')).toHaveLength(1);
    expect(byTestId(r.root, 'pending-row')).toHaveLength(1);
    expect(texts(r.root)).toContain(he('archive.error.title'));
    expect(any(r.root, 'archive-retry')).not.toHaveLength(0);
    expect(any(r.root, 'archive-error-line')).toHaveLength(1);
    expect(any(r.root, 'archive-tabs')).not.toHaveLength(0);
  });

  it('error with nothing held: the full error screen, as before', async () => {
    const h = await harness();
    h.srv.online = false;
    const r = await h.mount(<ArchiveScreen />);
    await flush();
    expect(texts(r.root)).toContain(he('archive.error.title'));
    expect(any(r.root, 'archive-error-line')).toHaveLength(0);
    expect(byTestId(r.root, 'moment-row')).toHaveLength(0);
  });

  it('an empty list with a deletion not yet sent still draws its card', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed('owed1'));
    const r = await h.mount(<ArchiveScreen />);
    await flush();
    h.srv.failDelete = true;
    h.s().setOnline(false); h.srv.online = false;
    await act(() => h.s().deleteMoment('owed1'));
    h.srv.online = true; h.s().setOnline(true);
    await flush();
    expect(h.s().pendingDeletes).toHaveLength(1);
    await setMoments(h, { state: 'empty', items: [] });
    expect(any(r.root, 'owed-retry')).not.toHaveLength(0);
    expect(texts(r.root)).not.toContain(he('archive.empty.title'));
  });
});

describe('archive: the list does not replay its entrance', () => {
  it('turning the load state over keeps the list\'s key (the kind of content and the tab, not the state)', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed('m1'));
    const r = await h.mount(<ArchiveScreen />);
    await flush();
    const keys = () => r.root.findAll((n: any) => n.type === EnterView && (n as any)._fiber.key != null).map((n: any) => n._fiber.key);
    const before = keys();
    expect(before.length).toBeGreaterThan(0);
    await setMoments(h, { state: 'loading' });
    expect(keys()).toEqual(before);
    await setMoments(h, { state: 'list' });
    expect(keys()).toEqual(before);
  });
});
