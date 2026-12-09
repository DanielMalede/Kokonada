import { createArchiveAdapter, type ArchiveAdapterDeps } from '../../../app/adapters/archiveAdapter.ts';
import type { ApiResult } from '../../../net/apiClient';
import type { SessionsPage } from '../../../experience/history/sessionsApi';

// shadow.archiveAllowlist (P8 charter §2 "Adapter strip", R2 RA-144; spec §3; QA-097 amended): the archive adapter
// builds each row from exactly {id, createdAt, source, taps, erased}. A note, a heart value, a track list, the
// provider, the activity, the skip count and a field the DTO gains later never reach the page.

const PLANTED = {
  id: '65a1b2c3d4e5f60718293a4b',
  createdAt: '2026-12-08T10:00:00.000Z',
  moodKey: 'calm',
  title: 'Calm',
  source: 'manual',
  provider: 'spotify',
  activity: 'walking',
  activityLabel: 'Walking',
  contextPrompt: 'PLANTED-NOTE my private words',
  isFallback: false,
  skipCount: 4,
  trackCount: 2,
  tracks: [{ id: 't1', title: 'PLANTED-TRACK', artist: 'PLANTED-ARTIST' }],
  heartRate: 88,
  biometricSnapshot: { hr: 88 },
  futureField: 'PLANTED-FUTURE',
  taps: [{ x: 0.2, y: 0.4 }],
};

function deps(over: Partial<ArchiveAdapterDeps> = {}, answer: ApiResult<SessionsPage> = { ok: true, data: { items: [PLANTED as never], nextCursor: null } }): ArchiveAdapterDeps {
  return {
    fetchPage: async () => answer,
    session: { sessionEpoch: () => 1, subscribe: () => () => {} },
    tapsEnabled: true,
    ...over,
  };
}

describe('shadow.archiveAllowlist', () => {
  it('a row carries exactly the five allowlisted keys, and none of the planted values', async () => {
    const answer = await createArchiveAdapter(deps()).page(null);
    if (!answer.ok) throw new Error('expected a page');
    expect(answer.rows).toHaveLength(1);
    expect(Object.keys(answer.rows[0]).sort()).toEqual(['createdAt', 'erased', 'id', 'source', 'taps']);
    const text = JSON.stringify(answer);
    for (const planted of ['PLANTED', '88', 'walking', 'Walking', 'spotify', 'calm', 'skipCount']) expect(text).not.toContain(planted);
  });

  it('the taps are copied as plain {x, y} points, never the server object itself', async () => {
    const answer = await createArchiveAdapter(deps()).page(null);
    if (!answer.ok) throw new Error('expected a page');
    expect(answer.rows[0].taps).toEqual([{ x: 0.2, y: 0.4 }]);
    expect(answer.rows[0].taps).not.toBe(PLANTED.taps);
  });
});
