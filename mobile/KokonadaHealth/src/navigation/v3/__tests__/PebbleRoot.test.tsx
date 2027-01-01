// The v3 root: splash → onboarding → the board; the tab bar; the toast; the board's sheets (the list
// alternative to the plate, the context, the next set's plan) and "אישי" with its rows.
import React from 'react';
import { act, press, texts, button } from '../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../PebbleRoot';

const wait = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));

describe('v3 root', () => {
  it('splash until ready (at least 600 ms), then onboarding, then the board', async () => {
    const h = await harness({ boot: false });
    const r = await h.mount(<PebbleRoot />);
    expect(h.s().screen).toBe('splash');
    expect(texts(r.root)).toContain('נושמים פעם אחת, ואז ממשיכים');
    await wait(300);
    expect(h.s().screen).toBe('splash');
    await wait(500);
    expect(h.s().ready).toBe(true);
    expect(h.s().screen).toBe('onb');
    await press(r.root, 'דילוג');
    expect(h.s().screen).toBe('session');
    expect(texts(r.root)).toContain('מה ההרגשה?');
  });

  it('the tab bar: "ארכיון" and back to "עכשיו"; while a set plays "עכשיו" is the playing screen', async () => {
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await press(r.root, 'ארכיון');
    await flush();
    expect(h.s().screen).toBe('archive');
    await press(r.root, 'עכשיו');
    expect(h.s().screen).toBe('session');
    await act(() => h.toPlaying());
    await press(r.root, 'ארכיון');
    await press(r.root, 'עכשיו');
    expect(h.s().screen).toBe('playing');
  });

  it('a toast is shown in the root and read politely', async () => {
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await act(() => h.s().showToast('gen.cancelled'));
    const toast = r.root.findAll((n) => n.props.testID === 'toast')[0];
    expect(toast.props.accessibilityLiveRegion).toBe('polite');
    expect(texts(r.root)).toContain('הבנייה בוטלה. הנקודות שמורות.');
  });

  it('the list alternative: a mood word marks its point; the same word again removes it', async () => {
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await press(r.root, 'בחירה מרשימה');
    expect(texts(r.root)).toContain('אותו לוח, בלי לגעת בו. אפשר לבחור עד שלוש.');
    await press(r.root, 'רוגע');
    expect(h.s().taps).toEqual([{ x: 0.25, y: -0.75 }]);
    await press(r.root, 'רוגע');
    expect(h.s().taps).toEqual([]);
  });

  it('the context sheet: one key, a second tap clears it', async () => {
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await press(r.root, 'הקשר');
    await press(r.root, 'הליכה');
    expect(h.s().contextKey).toBe('walking');
    await press(r.root, 'הליכה');
    expect(h.s().contextKey).toBeNull();
  });

  it('the next set: length, direction, a one-time style and no-learn, saved with If-Match', async () => {
    const h = await harness();
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await press(r.root, 'הסט הבא: אורך וכיוון');
    expect(texts(r.root)).toContain('רק לסט הבא. ההגדרות לא משתנות.');
    await press(r.root, '20 דק׳');
    await press(r.root, 'רך בהדרגה');
    await press(r.root, 'ג׳אז');
    await press(r.root, 'לא ללמוד מהסט הבא');
    await press(r.root, 'לשמור לסט הבא');
    await flush();
    expect(h.srv.nextPlan.persistent).toMatchObject({ setLenMin: 20, dir: 'down' });
    expect(h.srv.nextPlan.oneShot).toEqual({ styles: ['jazz'], noLearn: true });
    expect(h.s().sheet).toBeNull();
  });

  it('"אישי": with no consent given, the vault leads to the consent screen', async () => {
    const h = await harness();
    h.s().go('you');
    const r = await h.mount(<PebbleRoot />);
    await press(r.root, 'נתוני בריאות וחשבון');
    expect(h.s().screen).toBe('vault');
    await press(r.root, 'לתת הסכמה');
    expect(h.s().screen).toBe('consent');
  });

  it('"אישי": the music settings lead to the learned screen, the vault asks the withdrawal in place; the language switches the whole app', async () => {
    const h = await harness({ granted: true });
    h.s().go('session');
    const r = await h.mount(<PebbleRoot />);
    await press(r.root, 'האזור האישי');
    expect(h.s().screen).toBe('you');
    await press(r.root, 'הגדרות מוזיקה');
    expect(h.s().screen).toBe('music');
    await press(r.root, 'מה Kokonada למדה');
    await flush();
    expect(h.s().screen).toBe('learned');
    // The prototype's back bar of the learned screen names and leads to the music settings (V.learned, backBar('go:music')).
    await press(r.root, 'הגדרות מוזיקה');
    expect(h.s().screen).toBe('music');
    await press(r.root, 'אישי');
    expect(h.s().screen).toBe('you');
    await press(r.root, 'ביטול ההסכמה לנתוני בריאות');
    expect(h.s().screen).toBe('vault'); // the account screen, where the consent state is shown
    // With a consent the withdrawal is asked in the vault itself (prototype L604), in two presses; the consent screen is reached from the vault to give one (next test).
    await press(r.root, 'ביטול ההסכמה');
    expect(h.s().screen).toBe('vault');
    expect(texts(r.root)).toContain('לבטל את ההסכמה לנתוני בריאות?');
    await press(r.root, 'להשאיר');
    expect(h.s().grantId).toBe('g0');
    await press(r.root, 'אישי');
    expect(h.s().screen).toBe('you');
    await press(r.root, 'שפה');
    await press(r.root, 'English');
    expect(h.s().lang).toBe('en');
    expect(texts(r.root)).toContain('Connections');
    await press(r.root, 'Back');
    expect(h.s().screen).toBe('session');
    expect(button(r.root, 'Now')).toBeTruthy();
    expect(texts(r.root)).toContain('How do you feel?');
  });
});
