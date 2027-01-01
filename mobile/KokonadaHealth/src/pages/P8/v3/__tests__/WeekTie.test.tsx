// RA-6: as many pleasant points as unpleasant ones: "most of your points" is true of neither, so no side is said. What is left is the
// existing sentence's own count.
import React from 'react';
import { act, press, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { t } from '../../../../i18n/v3/t';
import { ArchiveScreen } from '../ArchiveScreen';

const NOW = new Date('2026-12-20T12:00:00Z');
// The oldest is six days back: a first week has no sentence beside the map.
const row = (id: string, x: number, day: number) => ({ momentId: id, kind: 'set', createdAt: `2026-12-${day}T10:00:00.000Z`, endedAt: null, taps: [{ x, y: 0.4 }], contextKey: null, tz: null, answers: { fit: null, reasons: [], after: [] } });
async function week(xs: number[], lang: 'he' | 'en') {
  const h = await harness();
  h.srv.moments = xs.map((x, i) => row(`m${i}`, x, i ? 20 : 14)) as never;
  await act(() => h.store.setState({ screen: 'archive', lang } as never));
  const r = await h.mount(<ArchiveScreen now={NOW} />);
  await act(() => new Promise((x) => setTimeout(() => x(undefined), 0)));
  await press(r.root, t('archive.tab.week', lang));
  return texts(r.root.findAll((n) => n.props.testID === 'week-sentence')[0]);
}

it('two and two: only how many points there were', async () => {
  expect(await week([0.6, 0.5, -0.4, -0.3], 'he')).toBe('4 נקודות ב-7 ימים.');
  expect(await week([0.6, 0.5, -0.4, -0.3], 'en')).toBe('4 points in 7 days.');
});
it('three of four: the side of most of them, as before', async () => {
  expect(await week([0.6, 0.5, 0.4, -0.3], 'he')).toContain(t('archive.sum.pleasant', 'he'));
});
