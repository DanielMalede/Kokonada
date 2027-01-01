// Older moments (resilience C-4, MB-736): the list is paged by the server, 30 at a time. At its end a quiet pill reads the next page; while
// one is coming a pulsing card stands there; if it fails the words say what already loaded stays, with a retry. The week view, which counts
// only what is loaded, says so while older moments may still hold days of the week, and offers the same pill.
import React from 'react';
import { act, byTestId, press, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { ArchiveScreen } from '../ArchiveScreen';
import { t } from '../../../../i18n/v3/t';
import type { MomentDetail } from '../../../../net/wire';

const he = (k: Parameters<typeof t>[0]) => t(k, 'he');
const any = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const MIN = 60_000;
const seed = (i: number, ago = 0): MomentDetail & { learnRows: number } => ({
  momentId: `m${i}`, kind: 'set', createdAt: new Date(Date.now() - ago - i * MIN).toISOString(), endedAt: null, taps: [{ x: 0.2, y: 0.2 }], contextKey: 'walking', plan: null,
  answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0,
});
const many = (n: number, ago = 0) => Array.from({ length: n }, (_, i) => seed(i, ago));

async function archive(seed: Array<MomentDetail & { learnRows: number }>) {
  const h = await harness({ granted: true });
  h.srv.moments.push(...seed);
  const r = await h.mount(<ArchiveScreen />);
  await flush();
  return { h, r };
}

describe('archive: older moments', () => {
  it('a full page: the pill at the list end reads the next page, and the pill goes once every moment is here', async () => {
    const { h, r } = await archive(many(35));
    expect(byTestId(r.root, 'moment-row')).toHaveLength(30);
    expect(texts(r.root)).toContain(he('archive.more'));
    expect(byTestId(r.root, 'archive-more')).toHaveLength(1);
    await act(async () => { await byTestId(r.root, 'archive-more')[0].props.onPress(); });
    await flush();
    expect(h.s().moments.items).toHaveLength(35);
    expect(byTestId(r.root, 'moment-row')).toHaveLength(35);
    expect(byTestId(r.root, 'archive-more')).toHaveLength(0);
  });

  it('fewer than a page: no pill', async () => {
    const { r } = await archive(many(5));
    expect(byTestId(r.root, 'moment-row')).toHaveLength(5);
    expect(byTestId(r.root, 'archive-more')).toHaveLength(0);
    expect(texts(r.root)).not.toContain(he('archive.more'));
  });

  it('a page on its way: a pulsing card stands in place of the pill; a page that failed says what stays, and the retry reads again', async () => {
    const { h, r } = await archive(many(35));
    await act(async () => { h.store.setState({ momentsMore: 'loading' } as never); });
    expect(any(r.root, 'archive-more-skeleton')).toHaveLength(1);
    expect(byTestId(r.root, 'archive-more')).toHaveLength(0);
    await act(async () => { h.store.setState({ momentsMore: 'error' } as never); });
    expect(texts(r.root)).toContain(he('archive.more.error'));
    expect(any(r.root, 'archive-more-skeleton')).toHaveLength(0);
    expect(byTestId(r.root, 'moment-row')).toHaveLength(30);
    await act(async () => { await byTestId(r.root, 'archive-more')[0].props.onPress(); });
    await flush();
    expect(h.s().moments.items).toHaveLength(35);
  });

  it('the week view says it counts what is loaded while the oldest loaded moment is still inside the week, and offers the pill; not when it is past it', async () => {
    const inside = await archive(many(35));
    await press(inside.r.root, he('archive.tab.week'));
    expect(texts(inside.r.root)).toContain(he('archive.week.partial'));
    expect(byTestId(inside.r.root, 'archive-more')).toHaveLength(1);
    const past = await archive(many(35, 9 * 24 * 3_600_000));
    await press(past.r.root, he('archive.tab.week'));
    expect(texts(past.r.root)).not.toContain(he('archive.week.partial'));
  });
});
