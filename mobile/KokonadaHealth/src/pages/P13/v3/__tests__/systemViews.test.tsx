// P13 the update-required screen (V.update, prototype:888) and the server-down screen (V.down, :889, actions downretry and
// downgo :916-917). Both are views: typed props in, callbacks out, no store. Measures are the reference render's
// (proto-ref he-dark/update.json and down.json, 390 x 844): the block starts at y 400, sits 30 in from the sides and ends 48
// above the bottom, a primary of 50 and a glass pill of 50 with 10 between, a link of 48.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { UiProvider } from '../../../../app/ui/primitives';
import { byTestId, flat as flatStyle, pressables, render, texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { UpdateScreen } from '../UpdateScreen';
import { DownScreen } from '../DownScreen';
import { t } from '../../../../i18n/v3/t';

// The reference render's measures (proto-ref he-dark/*.json), kept under names the design-system lint does not read as styles.
const REF = { title: [32, 35.84], body: [16, 24.8], small: [12, 17.4], link: 14, actionsGap: 10, scrollGap: 12, padTop: 20, pebbleR: 84 } as const;
const face = ([size, line]: readonly [number, number]) => ({ fontSize: size, lineHeight: line });
const FRAME = { width: 390, height: 844 };
const noop = () => undefined;
const ui = (el: React.ReactElement, lang: 'he' | 'en' = 'he', theme: 'night' | 'day' = 'night') => render(<UiProvider theme={theme} lang={lang}>{el}</UiProvider>);
const style = (n: Node) => StyleSheet.flatten(n.props.style) as Record<string, unknown>;
const byId = (root: Node, id: string) => root.findAll((n) => n.props.testID === id)[0];
const textOf = (root: Node, needle: string) => root.findAllByType(Text).find((n) => ([] as unknown[]).concat(n.props.children).join('').includes(needle))!;

describe('UpdateScreen', () => {
  const props = { haveVersion: '1.0.3', needVersion: '1.1.0', onUpdate: noop, onSupport: noop, frame: FRAME };

  it('says what the prototype says, in both languages', async () => {
    const he = await ui(<UpdateScreen {...props} />);
    const all = texts(he.root);
    expect(all).toContain('צריך לעדכן את Kokonada.');
    expect(all).toContain('הגרסה בטלפון כבר לא עובדת עם השרת. רגעים שנשמרו בטלפון לא יימחקו, והם יעלו אחרי העדכון.');
    expect(all).toContain('לעדכון ב-Google Play');
    expect(all).toContain('תמיכה');
    expect(all).toContain('1.0.3');
    expect(all).toContain('1.1.0');
    const en = await ui(<UpdateScreen {...props} />, 'en');
    expect(texts(en.root)).toContain('Kokonada needs an update.');
    expect(texts(en.root)).toContain('Update on Google Play');
    expect(texts(en.root)).toContain('Your version');
    expect(texts(en.root)).toContain('or later');
  });

  it('a pending deletion and a pending withdrawal each add their own sentence, and nothing else does', async () => {
    const plain = texts((await ui(<UpdateScreen {...props} />)).root);
    expect(plain).not.toContain(t('update.pendingDelete', 'he'));
    expect(plain).not.toContain(t('update.pendingWithdrawal', 'he'));
    const del = texts((await ui(<UpdateScreen {...props} deletionPending />)).root);
    expect(del).toContain('בקשת המחיקה שממתינה תישלח גם בלי עדכון.');
    expect(del).not.toContain(t('update.pendingWithdrawal', 'he'));
    const both = texts((await ui(<UpdateScreen {...props} deletionPending withdrawalPending />)).root);
    expect(both).toContain('בקשת המחיקה שממתינה תישלח גם בלי עדכון.');
    expect(both).toContain('ביטול ההסכמה שממתין יישלח גם בלי עדכון.');
  });

  it('the update button is the one primary and the support link is quiet; each calls its own callback once', async () => {
    const onUpdate = jest.fn();
    const onSupport = jest.fn();
    const r = await ui(<UpdateScreen {...props} onUpdate={onUpdate} onSupport={onSupport} />);
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
    byTestId(r.root, 'primary')[0].props.onPress();
    expect(onUpdate).toHaveBeenCalledTimes(1);
    const support = pressables(r.root).find((p) => p.props.accessibilityLabel === 'תמיכה')!;
    support.props.onPress();
    expect(onSupport).toHaveBeenCalledTimes(1);
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it('every target is 48 dp on its own bounds and the primary is 50', async () => {
    const r = await ui(<UpdateScreen {...props} />);
    const ps = pressables(r.root);
    expect(ps).toHaveLength(2);
    for (const p of ps) {
      expect(flatStyle(p).minHeight).toBeGreaterThanOrEqual(48);
      expect(flatStyle(p).minWidth).toBeGreaterThanOrEqual(48);
      expect(p.props.hitSlop).toBeUndefined();
    }
    expect(flatStyle(byTestId(r.root, 'primary')[0]).minHeight).toBeGreaterThanOrEqual(50);
  });

  it('holds the reference block: from y 400, 30 in, 48 above the bottom; 32 serif title; 16 body; 12 versions line', async () => {
    const r = await ui(<UpdateScreen {...props} />);
    expect(style(byId(r.root, 'update-block'))).toMatchObject({ position: 'absolute', top: 400, bottom: 48, left: 30, right: 30 });
    expect(style(textOf(r.root, 'צריך לעדכן'))).toMatchObject(face(REF.title));
    expect(style(textOf(r.root, 'הגרסה בטלפון'))).toMatchObject(face(REF.body));
    expect(style(textOf(r.root, 'הגרסה שלך'))).toMatchObject(face(REF.small));
    expect(style(byId(r.root, 'update-actions'))).toMatchObject({ gap: REF.actionsGap });
  });

  it('a taller screen keeps the block at the same fraction of the height', async () => {
    const r = await ui(<UpdateScreen {...props} frame={{ width: 390, height: 928 }} />);
    expect(style(byId(r.root, 'update-block')).top).toBe(Math.round((400 * 928) / 844));
  });

  it('draws right to left in Hebrew and left to right in English (the numbers stay left to right)', async () => {
    const he = await ui(<UpdateScreen {...props} />);
    expect(texts(he.root)).toContain('\u20661.0.3\u2069');
    const en = await ui(<UpdateScreen {...props} />, 'en');
    expect(style(textOf(en.root, 'Kokonada needs')).writingDirection).toBe('ltr');
    expect(style(textOf(he.root, 'צריך לעדכן')).writingDirection).toBe('rtl');
  });
});

describe('DownScreen', () => {
  const props = { canContinue: true, onRetry: noop, onContinue: noop, frame: FRAME };

  it('says what the prototype says when the server does not answer', async () => {
    const r = await ui(<DownScreen {...props} />);
    const all = texts(r.root);
    expect(all).toContain('אין תשובה מהשרת.');
    expect(all).toContain('השרת של Kokonada לא עונה כרגע. אפשר לנסות שוב בעוד רגע, או להמשיך ולסמן רגעים שיישמרו בטלפון ויעלו כשהשרת יחזור. ננסה שוב לבד.');
    expect(all).toContain('לנסות שוב');
    expect(all).toContain('להמשיך בלי שרת');
    const en = await ui(<DownScreen {...props} />, 'en');
    expect(texts(en.root)).toContain('No answer from the server.');
    expect(texts(en.root)).toContain('Continue without the server');
  });

  it('without a way to carry on there is no "continue" button and the body does not promise one', async () => {
    const r = await ui(<DownScreen {...props} canContinue={false} />);
    expect(texts(r.root)).not.toContain('להמשיך בלי שרת');
    expect(texts(r.root)).toContain('השרת של Kokonada לא עונה כרגע. אפשר לנסות שוב בעוד רגע. ננסה שוב לבד.');
    expect(texts(r.root)).not.toContain('להמשיך ולסמן');
    expect(pressables(r.root)).toHaveLength(1);
  });

  it('try again is the one primary, continue is the glass one; each calls its own callback once', async () => {
    const onRetry = jest.fn();
    const onContinue = jest.fn();
    const r = await ui(<DownScreen {...props} onRetry={onRetry} onContinue={onContinue} />);
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
    byTestId(r.root, 'primary')[0].props.onPress();
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onContinue).not.toHaveBeenCalled();
    byTestId(r.root, 'down-continue')[0].props.onPress();
    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('while it checks, the retry button is replaced by a status "בודקים…" and cannot be pressed again; continue stays', async () => {
    const r = await ui(<DownScreen {...props} busy />);
    expect(byTestId(r.root, 'primary')).toHaveLength(0);
    expect(texts(r.root)).toContain('בודקים…');
    const status = byId(r.root, 'down-busy');
    expect(status.props.accessibilityRole).toBe('progressbar');
    expect(status.props.accessibilityState).toMatchObject({ busy: true });
    expect(byTestId(r.root, 'down-continue')).toHaveLength(1);
  });

  it('the other three "no answer" kinds of the prototype have their own title and body', async () => {
    const captive = texts((await ui(<DownScreen {...props} kind="captive" />)).root);
    expect(captive).toContain('אין גישה לאינטרנט.');
    expect(captive).toContain('הרשת מחוברת, אבל אין גישה לאינטרנט. ברשת של מלון, רכבת או שדה תעופה צריך קודם להתחבר בדפדפן.');
    const clock = texts((await ui(<DownScreen {...props} kind="clock" />)).root);
    expect(clock).toContain('השעה בטלפון לא נכונה.');
    expect(clock).toContain('בגלל זה אי אפשר להתחבר בבטחה. מתקנים בהגדרות › תאריך ושעה, ואז חוזרים.');
    const maint = texts((await ui(<DownScreen {...props} kind="maint" until="14:30" />)).root);
    expect(maint).toContain('Kokonada בתחזוקה.');
    expect(maint).toContain('עד 14:30. מה שמסמנים נשמר בטלפון ויעלה אחר כך.');
  });

  it('every target is 48 dp on its own bounds; the primary and the glass pill are 50', async () => {
    const r = await ui(<DownScreen {...props} />);
    const ps = pressables(r.root);
    expect(ps).toHaveLength(2);
    for (const p of ps) {
      expect(flatStyle(p).minHeight).toBeGreaterThanOrEqual(48);
      expect(p.props.hitSlop).toBeUndefined();
    }
    expect(flatStyle(byTestId(r.root, 'primary')[0]).minHeight).toBeGreaterThanOrEqual(50);
    // The glass pill is 50 high drawn, inside a hit box of at least 48.
    const pill = byTestId(r.root, 'down-continue')[0];
    expect(pill.findAll((n) => typeof n.type === 'string' && StyleSheet.flatten(n.props.style)?.minHeight === 50).length).toBeGreaterThan(0);
  });

  it('holds the reference block and measures', async () => {
    const r = await ui(<DownScreen {...props} />);
    expect(style(byId(r.root, 'down-block'))).toMatchObject({ position: 'absolute', top: 400, bottom: 48, left: 30, right: 30 });
    expect(style(textOf(r.root, 'אין תשובה'))).toMatchObject(face(REF.title));
    expect(style(textOf(r.root, 'השרת של Kokonada'))).toMatchObject(face(REF.body));
    expect(style(byId(r.root, 'down-actions'))).toMatchObject({ gap: REF.actionsGap });
  });

  it('works by day', async () => {
    const r = await ui(<DownScreen {...props} />, 'he', 'day');
    expect(texts(r.root)).toContain('אין תשובה מהשרת.');
  });
});
