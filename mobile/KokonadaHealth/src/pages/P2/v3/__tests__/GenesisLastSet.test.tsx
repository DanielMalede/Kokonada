// prototype :534: a build that failed offers the last set, also after a start, when only the list knows it; the sentence says it too.
import React from 'react';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { t } from '../../../../i18n/v3/t';
import { GenesisScreen } from '../GenesisScreen';

const row = (kind: 'set' | 'note') => ({ momentId: 'm9', kind, createdAt: '2026-12-20T10:00:00Z', endedAt: null, taps: [{ x: 0.2, y: 0.3 }], contextKey: null, tz: null, answers: { fit: null, reasons: [], after: [] } });
async function failed(kind: 'set' | 'note') {
  const h = await harness();
  await act(() => h.store.setState((s: any) => ({ screen: 'genesis', lastSetMomentId: null, moments: { state: 'list', items: [row(kind)] }, set: { ...s.set, phase: 'failed', failure: 'GENERIC' } }) as never));
  return texts((await h.mount(<GenesisScreen />)).root);
}

it('a set in the list is offered', async () => { expect(await failed('set')).toContain(t('gen.playLast', 'he')); });
it('a note is no set: nothing to play', async () => { expect(await failed('note')).not.toContain(t('gen.playLast', 'he')); });
