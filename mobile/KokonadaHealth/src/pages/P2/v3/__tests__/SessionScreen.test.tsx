// P2 the board and genesis: body data before a tap colours the pebble with an estimate and no mood word
// (DEC-207); the AI notice, plus the body sentence only while body data is live (DEC-216); the one primary
// button appears only after a tap (components.primaryButton.appearsOnlyAfterTap); the build, its failure card
// and the cancel (prototype fixB_t1 dev1).
import React from 'react';
import { act, press, texts, byTestId, pressables, button } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SessionScreen } from '../SessionScreen';
import { GenesisScreen } from '../GenesisScreen';

const AI = 'שירות AI מציע את השירים לפי מה שסימנת. הוא עלול לטעות.';
const BODY = 'הצבע והמילה בחלוק הם הערכה אוטומטית של מצב הגוף לפי הדופק.';
const tapAt = async (root: any, lx: number, ly: number) => {
  const plate = byTestId(root, 'plate')[0];
  await act(() => plate.props.onPress({ nativeEvent: { locationX: lx, locationY: ly } }));
};

describe('P2 session board', () => {
  it('empty: the question, the AI notice without the body sentence, no primary button', async () => {
    const h = await harness();
    const r = await h.mount(<SessionScreen />);
    const tx = texts(r.root);
    expect(tx).toContain('מה ההרגשה?');
    expect(tx).toContain(AI);
    expect(tx).not.toContain(BODY);
    expect(tx).toContain('נגיעה בחלוק מסמנת נקודה, עד שלוש.');
    expect(byTestId(r.root, 'primary')).toHaveLength(0);
  });

  it('body data before a tap: colour and the body word as an estimate, the body sentence, no mood word', async () => {
    const h = await harness({ granted: true });
    const r = await h.mount(<SessionScreen />);
    await act(() => h.srv.push('body_state', { v: 3, bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: null }));
    const tx = texts(r.root);
    expect(tx).toContain('הגוף שלך עכשיו.');
    expect(tx).toContain('שקט');
    expect(tx).toContain('הגוף · הערכה מהדופק');
    expect(tx).toContain(BODY);
    expect(tx).not.toMatch(/רוגע|שלווה|איזון|שמחה/);
    expect(byTestId(r.root, 'primary')).toHaveLength(0);
  });

  it('a tap marks a point, names the mood and shows the one primary "ליצור סט", which builds', async () => {
    const h = await harness();
    const r = await h.mount(<SessionScreen />);
    await tapAt(r.root, 180, 50); // pleasant, more energy
    expect(h.s().taps).toHaveLength(1);
    expect(r.root.findAll((n) => n.props.testID === 'plate-dot').length).toBeGreaterThan(0);
    const tx = texts(r.root);
    expect(tx).toContain('ככה זה עכשיו.');
    expect(tx).toContain('1 מתוך 3 · הבחירה שלך');
    expect(tx).toMatch(/התלהבות|אנרגיה|שמחה/);
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
    await press(r.root, 'ליצור סט');
    await flush();
    expect(h.srv.log.filter((l) => l.event === 'set_start')).toHaveLength(1);
  });

  it('undo and clear', async () => {
    const h = await harness();
    const r = await h.mount(<SessionScreen />);
    await tapAt(r.root, 180, 50);
    await tapAt(r.root, 40, 200);
    expect(h.s().taps).toHaveLength(2);
    await press(r.root, 'הסרת האחרונה');
    expect(h.s().taps).toHaveLength(1);
    await press(r.root, 'ניקוי');
    expect(h.s().taps).toHaveLength(0);
  });

  it('server down: the primary becomes "לשמור את הרגע" with the server note', async () => {
    const h = await harness();
    const r = await h.mount(<SessionScreen />);
    await tapAt(r.root, 180, 50);
    await act(() => h.s().setServerDown(true));
    expect(texts(r.root)).toContain('הסט ייבנה כשהשרת יחזור.');
    await press(r.root, 'לשמור את הרגע');
    expect(h.s().pendingMoments).toHaveLength(1);
  });

  it('"התאם לגוף" is not on the board: no contract yet (BE-414), even with the server flag on', async () => {
    const h = await harness({ hrOffers: true, granted: true });
    const r = await h.mount(<SessionScreen />);
    expect(texts(r.root)).not.toContain('התאם לגוף');
  });

  it('"how is it now": the after title and "לשמור עם הרגע"', async () => {
    const h = await harness();
    await h.toPlaying();
    await h.s().endSet('user_stopped');
    h.s().startAfter();
    const r = await h.mount(<SessionScreen />);
    expect(texts(r.root)).toContain('ואיך עכשיו?');
    await tapAt(r.root, 118, 118);
    await press(r.root, 'לשמור עם הרגע');
    expect(h.s().screen).toBe('playing');
  });

  it('every pressable on the board is at least 48dp', async () => {
    const h = await harness();
    const r = await h.mount(<SessionScreen />);
    await tapAt(r.root, 180, 50);
    for (const p of pressables(r.root)) {
      const st = require('react-native').StyleSheet.flatten(p.props.style);
      expect(st.minHeight).toBeGreaterThanOrEqual(48);
      expect(st.minWidth).toBeGreaterThanOrEqual(48);
    }
  });
});

describe('P2 genesis', () => {
  it('building: the first-time line; back cancels and keeps the points', async () => {
    const h = await harness();
    h.s().tapPlate({ x: 0.2, y: 0.2 });
    h.srv.opts.failBuild = 'GENERIC';
    const r = await h.mount(<GenesisScreen />);
    const p = h.s().makeSet();
    expect(texts(r.root)).toContain('מכינים את הסט הראשון שלך. רק בפעם הראשונה…');
    await press(r.root, 'חזרה');
    await act(() => p);
    expect(h.s().screen).toBe('session');
    expect(h.s().taps).toHaveLength(1);
  });

  it('failure: the card, "לנסות שוב" as the one primary, then it plays', async () => {
    const h = await harness({ failBuild: 'GENERIC' });
    h.s().tapPlate({ x: 0.2, y: 0.2 });
    const r = await h.mount(<GenesisScreen />);
    await act(() => h.s().makeSet());
    await flush();
    const tx = texts(r.root);
    expect(tx).toContain('לא הצלחנו לבנות סט חדש עכשיו.');
    expect(tx).toContain('הנקודות שסימנת שמורות. אפשר לנסות שוב.');
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
    h.srv.opts.failBuild = null;
    await press(r.root, 'לנסות שוב');
    await flush();
    expect(h.s().set.phase).toBe('playing');
  });

  it('failure after an earlier set offers "לנגן את הסט האחרון"; "לשמור בלי מוזיקה" saves the moment', async () => {
    const h = await harness();
    await h.toPlaying();
    await h.s().endSet('user_stopped');
    h.srv.opts.failBuild = 'GENERIC';
    h.s().backToBoard();
    h.s().tapPlate({ x: 0.1, y: 0.1 });
    const r = await h.mount(<GenesisScreen />);
    await act(() => h.s().makeSet());
    await flush();
    expect(texts(r.root)).toContain('הסט האחרון שלך מחכה, ואפשר לנסות שוב.');
    expect(button(r.root, 'לנגן את הסט האחרון').props.disabled).toBeFalsy();
    await press(r.root, 'לשמור בלי מוזיקה');
    expect(h.s().screen).toBe('session');
    expect(h.s().taps).toEqual([]);
  });

  it('offline failure names the connection', async () => {
    const h = await harness();
    h.s().tapPlate({ x: 0.2, y: 0.2 });
    const r = await h.mount(<GenesisScreen />);
    h.srv.online = false;
    await act(() => h.s().makeSet());
    await flush();
    expect(texts(r.root)).toContain('החיבור נותק באמצע.');
  });
});
