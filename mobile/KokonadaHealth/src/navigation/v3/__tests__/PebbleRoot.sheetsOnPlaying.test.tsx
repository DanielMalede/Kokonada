// UI-1133 (L2 F6) and the check of every sheet a Playing or receipt button opens against where it is mounted: the set plan opens over the
// end card from "לבחור סגנונות לסט הבא" with one mount, closing it (back, close or save) returns to the end card as it was, and saving the plan
// touches the next set's plan only, never the set that played. The four kinds these screens open are each drawn once, by the root.
import React from 'react';
import { act, button, byTestId } from '../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../app/ui/__tests__/__fixtures__/harness';
import { PlayingScreen } from '../../../pages/P3/v3/PlayingScreen';
import { ReceiptScreen } from '../../../pages/P4/v3/ReceiptScreen';
import { SetPlanSheet } from '../../../pages/P2/v3/BoardSheets';
import { TrackFullSheet, UpNextSheet } from '../../../pages/P3/v3/PlayingSheets';
import { AiReportSheet } from '../../../pages/P9/v3/SupportSheets';
import { PebbleRoot } from '../PebbleRoot';

const named = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id);

async function endCard() {
  const h = await harness({ granted: true });
  await h.toPlaying();
  await h.s().go('playing');
  const r = await h.mount(<PebbleRoot />);
  await flush();
  await act(() => h.s().endSet('user_stopped'));
  await act(() => h.s().answerFit('partial'));
  await act(() => h.s().toggleReason('not_style'));
  await flush();
  expect(h.s().set.phase).toBe('ended');
  expect(named(r.root, 'why-card').length).toBeGreaterThan(0);
  return { h, r };
}
const snapshot = (h: Awaited<ReturnType<typeof harness>>) => JSON.stringify({ setId: h.s().set.setId, phase: h.s().set.phase, plan: h.s().set.plan, end: h.s().set.end });

describe('the set plan over the end card', () => {
  it('"לבחור סגנונות לסט הבא" opens it once, over the card, which stays', async () => {
    const { h, r } = await endCard();
    await act(() => byTestId(r.root, 'end-pick-styles')[0].props.onPress());
    await flush();
    expect(h.s().sheet).toMatchObject({ kind: 'setplan' });
    expect(r.root.findAllByType(SetPlanSheet)).toHaveLength(1);
    expect(r.root.findAllByType(PlayingScreen)).toHaveLength(1);
    expect(named(r.root, 'why-card').length).toBeGreaterThan(0);
  });
  it.each(['android back', 'the close cross', 'save'] as const)('%s: back to the end card as it was, the answers kept', async (how) => {
    const { h, r } = await endCard();
    const before = snapshot(h);
    await act(() => byTestId(r.root, 'end-pick-styles')[0].props.onPress());
    await flush();
    if (how === 'android back') await act(() => h.s().back(true));
    else if (how === 'the close cross') await act(() => h.s().closeSheet());
    else { await act(async () => { await button(r.root, 'לשמור לסט הבא').props.onPress(); }); await flush(); }
    expect(h.s().sheet).toBeNull();
    expect(r.root.findAllByType(SetPlanSheet)).toHaveLength(0);
    expect(h.s().screen).toBe('playing');
    expect(named(r.root, 'why-card').length).toBeGreaterThan(0);
    expect(h.s().set.end?.reasons).toEqual(['not_style']);
    expect(snapshot(h)).toBe(before);
  });
});

describe('every sheet a Playing or receipt button opens is mounted, once', () => {
  it.each([
    ['setplan', SetPlanSheet, 'playing'], ['upnext', UpNextSheet, 'playing'], ['trackfull', TrackFullSheet, 'playing'],
  ] as const)('%s on the playing screen', async (kind, Comp, screen) => {
    const h = await harness({ granted: true });
    await h.toPlaying();
    await h.s().go(screen);
    const r = await h.mount(<PebbleRoot />);
    await flush();
    expect(r.root.findAllByType(Comp as never)).toHaveLength(0);
    await act(() => h.s().openSheet({ kind } as never));
    await flush();
    expect(r.root.findAllByType(Comp as never)).toHaveLength(1);
    expect(r.root.findAllByType(PlayingScreen)).toHaveLength(1);
  });
  it('the AI report on the receipt', async () => {
    const h = await harness({ granted: true });
    const r = await h.mount(<PebbleRoot />);
    await act(() => h.s().go('receipt'));
    await act(() => h.s().openSheet({ kind: 'aireport', sentence: 'x', momentId: 'm-set', sentenceKey: 'rcpt.head.down' }));
    await flush();
    expect(r.root.findAllByType(AiReportSheet)).toHaveLength(1);
    expect(r.root.findAllByType(ReceiptScreen)).toHaveLength(1);
  });
});
