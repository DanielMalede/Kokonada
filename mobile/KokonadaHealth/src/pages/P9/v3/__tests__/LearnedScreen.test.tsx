// P9 "מה Kokonada למדה" (DEC-213, H-09…H-11): the rows from the server's facets, "לשכוח" per row, and the reset
// through an erasure dialog; offline, nothing is forgotten.
import React from 'react';
import { act, press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { t } from '../../../../i18n/v3/t';
import { LearnedScreen } from '../LearnedScreen';

const FACETS = [
  { facetKey: 'mood:calm', copyKey: 'calm.softer', fromMoments: 3, fromAnswers: 1, fromHeart: false },
  { facetKey: 'ctx:walking', copyKey: 'walking.livelier', fromMoments: 2, fromAnswers: 0, fromHeart: false },
];

describe('P9 learned', () => {
  it('empty: says nothing was learned yet', async () => {
    const h = await harness();
    const r = await h.mount(<LearnedScreen />);
    await flush();
    expect(texts(r.root)).toContain('מה Kokonada למדה');
    expect(texts(r.root)).toContain('עוד לא נלמד כלום. אחרי כמה סטים יופיעו כאן שורות.');
  });

  it('rows with their counts; "לשכוח" removes one', async () => {
    const h = await harness();
    h.srv.learned = { facets: FACETS, resetAt: null };
    const r = await h.mount(<LearnedScreen />);
    await flush();
    expect(byTestId(r.root, 'learned-forget')).toHaveLength(2);
    expect(texts(r.root)).toContain('מ-3 סטים');
    await act(() => byTestId(r.root, 'learned-forget')[0].props.onPress());
    await flush();
    expect(byTestId(r.root, 'learned-forget')).toHaveLength(1);
    expect(h.srv.learned.facets.map((f) => f.facetKey)).toEqual(['ctx:walking']);
  });

  it('reset: an erasure dialog; "לאפס" empties the list', async () => {
    const h = await harness();
    h.srv.learned = { facets: FACETS, resetAt: null };
    const r = await h.mount(<LearnedScreen />);
    await flush();
    await press(r.root, 'לאפס את כל מה שנלמד');
    expect(texts(r.root)).toContain('לאפס את כל מה ש-Kokonada למדה?');
    expect(byTestId(r.root, 'erasure-action')).toHaveLength(2);
    await press(r.root, 'לאפס');
    await flush();
    expect(h.srv.learned.facets).toEqual([]);
    expect(texts(r.root)).toContain('עוד לא נלמד כלום.');
  });

  it('offline: the note, and forgetting changes nothing', async () => {
    const h = await harness();
    h.srv.learned = { facets: FACETS, resetAt: null };
    const r = await h.mount(<LearnedScreen />);
    await flush();
    await act(() => h.s().setOnline(false));
    expect(texts(r.root)).toContain('אין חיבור. אפשר לשכוח שורות כשהחיבור יחזור.');
    await act(() => byTestId(r.root, 'learned-forget')[0].props.onPress());
    await flush();
    expect(h.srv.learned.facets).toHaveLength(2);
  });

  it('a key of the server\'s grammar reads its sentence; a key the app does not know reads the generic one; a facet the heart rate informed says so', async () => {
    const h = await harness();
    h.srv.learned = { facets: [
      { facetKey: 'ctx.walking.energy', copyKey: 'learned.ctx.walking.energy.livelier', fromMoments: 2, fromAnswers: 0, fromHeart: true },
      { facetKey: 'mood:x', copyKey: 'x.softer', fromMoments: 1, fromAnswers: 0, fromHeart: false },
    ], resetAt: null };
    const r = await h.mount(<LearnedScreen />);
    await flush();
    expect(texts(r.root)).toContain(t('learned.ctx.walking.energy.livelier', 'he'));
    expect(texts(r.root)).toContain(t('learned.row.unknown', 'he'));
    expect(texts(r.root)).toContain(t('learned.fromHeart.note', 'he'));
    expect(texts(r.root).split(t('learned.fromHeart.note', 'he')).length).toBe(2);
  });
});
