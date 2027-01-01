// The board's three flows from the state lane (prototype COACH :432-:436, the last set :532, BNR :929): the first run's coach
// in three steps, "להמשיך את …" for a returning user before a tap, and the bar that says the phone had no room for the moment,
// with its retry. The steps, the last set and the blocked save are the store's (coachStep, lastSetOf, saveBlocked); the screen
// only draws them and hands each press back. Presses are judged by what the real store does (the screen's actions are the
// store's first snapshot, so a spy on a later one would never be called).
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { CoachMark } from '../../../../design/pg/components/Moments';
import { SurfaceFrameContext, type SurfaceFrame } from '../../../../design/pg/surface/ScreenSurface';
import { SessionScreen } from '../SessionScreen';

const FRAME: SurfaceFrame = { width: 390, height: 844, place: { cx: 195, cy: 400, r: 124, opacity: 1 } };
const TAP = { x: 0.4, y: 0.3 };
const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const labelled = (root: any, label: string) => root.findAll((n: any) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');

async function mountWith(state: Record<string, unknown>) {
  const h = await harness();
  await act(() => h.store.setState({ screen: 'session', sheet: null, ...state } as never));
  const r = await h.mount(<SurfaceFrameContext.Provider value={FRAME}><SessionScreen /></SurfaceFrameContext.Provider>);
  return { h, r };
}
const coach = (root: any) => root.findAllByType(CoachMark);
const connected = (h: any) => ({ device: { ...h.s().device, spotify: 'connected' } });

describe('the first run\'s coach', () => {
  it('step 1 before a tap: what a tap does, a skip, under the plate with the arrow up (COACHPOS :1412)', async () => {
    const { r } = await mountWith({ firstRun: true, coachDone: false, coachAck: 0, taps: [] });
    const c = coach(r.root);
    expect(c).toHaveLength(1);
    expect(c[0].props).toMatchObject({ title: 'נגיעה בלוח מסמנת את ההרגשה עכשיו.', body: 'למעלה יותר אנרגיה, ימינה נעים יותר.', step: 1, steps: 3, stepsLabel: 'שלב 1 מתוך 3', arrow: 'up' });
    expect(c[0].props.actions.map((x: any) => x.label)).toEqual(['דילוג']);
    // UI-1000 (LOOK-1 finding 1): this pinned top 128, the prototype's markup default before COACHPOS moves the card; at 128 it
    // lay over the AI notice, the title and "pick from a list". The plate's bottom is 400 + 118; the card is 10 under it.
    expect(StyleSheet.flatten(host(r.root, 'coach-place')[0].props.style)).toMatchObject({ position: 'absolute', top: 528, start: 26, end: 26 });
    expect(StyleSheet.flatten(host(r.root, 'ctx-row')[0].props.style).top).toBe(528 + 96 + 8);
  });
  it('step 2 after a tap: "הבנתי" moves on and "דילוג" ends it, both the store\'s', async () => {
    const { h, r } = await mountWith({ firstRun: true, coachDone: false, coachAck: 0, taps: [TAP] });
    const c = coach(r.root)[0].props;
    expect(c).toMatchObject({ title: 'אפשר לסמן עוד שתי נקודות.', step: 2, arrow: 'up' });
    expect(c.body ?? '').toBe('');
    expect(c.actions.map((x: any) => x.label)).toEqual(['דילוג', 'הבנתי']);
    expect(c.actions[1].strong).toBe(true);
    await act(() => c.actions[1].onPress());
    expect(h.s().coachAck).toBe(2);
    expect(coach(r.root)[0].props.step).toBe(3);
    const again = await mountWith({ firstRun: true, coachDone: false, coachAck: 0, taps: [TAP] });
    await act(() => coach(again.r.root)[0].props.actions[0].onPress());
    expect(again.h.s().coachDone).toBe(true);
    expect(coach(again.r.root)).toHaveLength(0);
  });
  it('step 3 points at the button below by what it will do: build, wait for the line, or keep the moment', async () => {
    const built = await mountWith({ firstRun: true, coachDone: false, coachAck: 2, taps: [TAP] });
    await act(() => built.h.store.setState(connected(built.h) as never));
    const c = coach(built.r.root)[0].props;
    expect(c).toMatchObject({ title: 'כשמוכנים, הכפתור למטה בונה את הסט לפי מה שסימנת.', step: 3, arrow: 'none' });
    expect(c.actions.map((x: any) => x.label)).toEqual(['סיום']);

    await act(() => built.h.store.setState({ online: false }));
    expect(coach(built.r.root)[0].props.title).toBe('כשהחיבור יחזור, הכפתור למטה יבנה את הסט.');

    await act(() => built.h.store.setState({ online: true, device: { ...built.h.s().device, spotify: 'expired' } } as never));
    expect(coach(built.r.root)[0].props.title).toBe('כשמוכנים, הכפתור למטה שומר את הרגע בארכיון.');
    await act(() => coach(built.r.root)[0].props.actions[0].onPress());
    expect(built.h.s().coachDone).toBe(true);
  });
  it('a finished coach, a returning user or an open sheet draws none', async () => {
    expect(coach((await mountWith({ firstRun: true, coachDone: true, taps: [] })).r.root)).toHaveLength(0);
    expect(coach((await mountWith({ firstRun: false, coachDone: false, taps: [] })).r.root)).toHaveLength(0);
  });
});

describe('"להמשיך את …" the last set', () => {
  const SET = { momentId: 'm1', kind: 'set', createdAt: '2026-12-20T10:00:00Z', endedAt: null, taps: [{ x: 0.8, y: 0.8 }], contextKey: null, plan: null, answers: { fit: null, reasons: [], howNow: null } };
  it('a returning user before a tap is offered the newest set, by its archive name, and the press is the store\'s', async () => {
    const { h, r } = await mountWith({ firstRun: false, taps: [], lastSetMomentId: null, moments: { state: 'list', items: [SET] } });
    const footer = host(r.root, 'screen-footer');
    expect(footer).toHaveLength(1);
    // One button reaches TalkBack (the host view); its press is the composite's onPress.
    expect(host(r.root, 'session-last')).toHaveLength(1);
    expect(texts(host(r.root, 'session-last')[0])).toMatch(/^להמשיך את ".+"$/);
    const button = r.root.findAll((n: any) => n.props.testID === 'session-last' && typeof n.props.onPress === 'function');
    // The server is still building: it holds its answer, so the screen is the one the press opened.
    h.srv.holdAck.set('set_start', new Promise<void>(() => undefined));
    await act(async () => { button[0].props.onPress(); });
    expect(h.s().screen).toBe('genesis');
    expect(h.srv.log.filter((l) => l.event === 'set_start').map((l) => l.payload.from)).toEqual([{ kind: 'repeat', momentId: 'm1' }]);
  });
  it('none on the first run, after a tap, or with no set', async () => {
    const none = (root: any) => root.findAll((n: any) => n.props.testID === 'session-last');
    expect(none((await mountWith({ firstRun: true, coachDone: true, taps: [], moments: { state: 'list', items: [SET] } })).r.root)).toHaveLength(0);
    expect(none((await mountWith({ firstRun: false, taps: [TAP], moments: { state: 'list', items: [SET] } })).r.root)).toHaveLength(0);
    expect(none((await mountWith({ firstRun: false, taps: [], lastSetMomentId: null, moments: { state: 'list', items: [] } })).r.root)).toHaveLength(0);
  });
});

describe('the phone had no room for the moment', () => {
  it('the bar says so, with "לנסות שוב" that is the store\'s retry', async () => {
    const { h, r } = await mountWith({ firstRun: false, saveBlocked: true, taps: [TAP], online: true, serverDown: false });
    const bar = host(r.root, 'board-banner');
    expect(bar).toHaveLength(1);
    expect(texts(bar[0])).toContain('אין מקום בטלפון, הרגע לא נשמר.');
    const again = labelled(bar[0], 'לנסות שוב');
    expect(again.length).toBeGreaterThan(0);
    await act(async () => { again[0].props.onPress(); });
    expect(h.s().saveBlocked).toBe(false);
  });
});

describe('"ואיך עכשיו?" can be cancelled', () => {
  it('"ביטול" under the button, with or without a point, is the store\'s cancelAfterMode: back to the set', async () => {
    const { h, r } = await mountWith({ firstRun: false, afterMode: true, taps: [] });
    const cancel = r.root.findAll((n: any) => n.props.testID === 'session-after-cancel' && typeof n.props.onPress === 'function');
    expect(cancel.length).toBeGreaterThan(0);
    expect(texts(host(r.root, 'session-after-cancel')[0])).toBe('ביטול');
    await act(async () => { cancel[0].props.onPress(); });
    expect(h.s().afterMode).toBe(false);
    expect(h.s().screen).toBe('playing');
  });
});
