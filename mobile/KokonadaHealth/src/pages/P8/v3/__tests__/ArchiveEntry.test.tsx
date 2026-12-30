// T-4 (phone, 2026-12-30): every visit to the archive looked like a pop. A first load shows the skeleton, and the list that takes its place comes in
// with the prototype's entrance (L87 .enter); a second visit shows the held list in its first frame, coming in with the page's own entrance. A long
// list mounts its first screenful first and the rest a frame later.
import React from 'react';
import { act, press, byTestId, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { ArchiveScreen } from '../ArchiveScreen';
import { Entrance } from '../../../../design/pg/motion/Enter';
import { FIRST_ROWS } from '../metrics';
import type { MomentDetail } from '../../../../net/wire';

const NOW = new Date(2026, 11, 23, 14, 20);
const moment = (i: number): MomentDetail & { learnRows: number } => ({
  momentId: `m${i}`, kind: 'set', createdAt: new Date(NOW.getTime() - i * 3_600_000 * 5).toISOString(), endedAt: null, taps: [{ x: 0.2, y: 0.2 }], contextKey: 'walking', plan: null,
  answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0,
});

/** The body's entrance, told apart from the screen's own by its key (`loading` for the skeleton, `content` for what takes its place). */
const bodyEntrance = (root: Node, key: 'loading' | 'content') =>
  root.findAll((n) => n.type !== Entrance && (n as unknown as { _fiber?: { key: string | null } })._fiber?.key === key);
const entrance = (root: Node, key: 'loading' | 'content') => bodyEntrance(root, key)[0].findAll((n) => n.type === Entrance)[0];
const rows = (root: Node) => byTestId(root, 'moment-row');
const any = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');

describe('archive: a first load and a second visit (T-4)', () => {
  it('a first load draws the skeleton with the page, and the list that takes its place plays the prototype\'s entrance', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(moment(1), moment(2));
    // The fake server answers within the mount: the list read waits here, so the skeleton's own frame can be seen.
    let answer!: () => void;
    const gate = new Promise<void>((resolve) => { answer = resolve; });
    const real = h.srv.http.request;
    h.srv.http.request = (async (...args: Parameters<typeof real>) => {
      if (args[1].startsWith('/api/moments?')) await gate;
      return real(...args);
    }) as typeof real;
    const r = await h.mount(<ArchiveScreen now={NOW} />);
    expect(any(r.root, 'archive-loading').length).toBeGreaterThan(0);
    expect(entrance(r.root, 'loading').props.joins).toBe(true);
    await act(() => answer());
    await flush();
    expect(any(r.root, 'archive-loading')).toHaveLength(0);
    expect(rows(r.root)).toHaveLength(2);
    expect(entrance(r.root, 'content').props.joins).toBe(false);
  });

  it('a second visit shows the held rows in its first frame, with no skeleton, and they come in with the page', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(moment(1), moment(2));
    const first = await h.mount(<ArchiveScreen now={NOW} />);
    await flush();
    await act(async () => { first.unmount(); });
    const second = await h.mount(<ArchiveScreen now={NOW} />);
    expect(any(second.root, 'archive-loading')).toHaveLength(0);
    expect(rows(second.root)).toHaveLength(2);
    expect(entrance(second.root, 'content').props.joins).toBe(true);
    await flush(); // the list is read again behind it
    expect(rows(second.root)).toHaveLength(2);
    expect(entrance(second.root, 'content').props.joins).toBe(true);
  });

  it('a tab change and a second read keep the content\'s entrance as it is: nothing plays again', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(moment(1), moment(30));
    const r = await h.mount(<ArchiveScreen now={NOW} />);
    await flush();
    const before = bodyEntrance(r.root, 'content')[0];
    await press(r.root, '7 ימים');
    expect(bodyEntrance(r.root, 'content')).toHaveLength(before ? 1 : 0);
    await press(r.root, 'רגעים');
    await act(async () => { await h.s().loadMoments(); });
    expect(any(r.root, 'archive-loading')).toHaveLength(0);
    expect(entrance(r.root, 'content').props.joins).toBe(false);
  });
});

describe('archive: a long list mounts its first screenful first (T-4)', () => {
  it('the first frame holds the first rows and no "older moments" pill; the rest follows', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(...Array.from({ length: 31 }, (_, i) => moment(i + 1)));
    const first = await h.mount(<ArchiveScreen now={NOW} />);
    await flush();
    await act(async () => { first.unmount(); });
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
    try {
      const r = await h.mount(<ArchiveScreen now={NOW} />);
      expect(rows(r.root)).toHaveLength(FIRST_ROWS);
      expect(byTestId(r.root, 'archive-more')).toHaveLength(0);
      await act(async () => { jest.advanceTimersByTime(20); });
      expect(rows(r.root)).toHaveLength(30);
      expect(byTestId(r.root, 'archive-more')).toHaveLength(1);
    } finally {
      jest.useRealTimers();
    }
  });
});
