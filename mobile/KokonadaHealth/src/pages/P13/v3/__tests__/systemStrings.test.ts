// The system lane's words are the prototype's, character for character (prototype:887-889 crash, update, down; :1034-1040 the
// shade; :1019, :1058 the notification texts and the reminder's off action), with a plain hyphen where the prototype has a
// maqaf (the font-coverage guard holds U+05B0-U+05C7 at none).
import { STRINGS } from '../../../../i18n/v3/strings';
import { SYSTEM_STRINGS } from '../../../../i18n/v3/strings.system';
import { t } from '../../../../i18n/v3/t';

describe('system strings', () => {
  it('Hebrew is the prototype\'s, word for word', () => {
    const he = (k: keyof typeof SYSTEM_STRINGS) => SYSTEM_STRINGS[k].he;
    expect(he('crash.title')).toBe('משהו נשבר באפליקציה.');
    expect(he('crash.body')).toBe('התקלה אצלנו. מה שכבר נשמר בטלפון נשאר שם.');
    expect(he('crash.code')).toBe('קוד תקלה: {code}');
    expect(he('crash.reopen')).toBe('לפתוח מחדש');
    expect(he('crash.report')).toBe('לשלוח דיווח במייל');
    expect(he('crash.note')).toBe('ייפתח מייל עם קוד התקלה, הגרסה ודגם הטלפון. אפשר לקרוא אותו לפני השליחה. בלי נתוני בריאות ובלי רגעים.');
    expect(he('update.title')).toBe('צריך לעדכן את Kokonada.');
    expect(he('update.body')).toBe('הגרסה בטלפון כבר לא עובדת עם השרת. רגעים שנשמרו בטלפון לא יימחקו, והם יעלו אחרי העדכון.');
    expect(he('update.pendingDelete')).toBe('בקשת המחיקה שממתינה תישלח גם בלי עדכון.');
    expect(he('update.pendingWithdrawal')).toBe('ביטול ההסכמה שממתין יישלח גם בלי עדכון.');
    expect(he('update.versions')).toBe('הגרסה שלך {have} · נדרשת {need} ומעלה');
    expect(he('update.go')).toBe('לעדכון ב-Google Play');
    expect(he('update.support')).toBe('תמיכה');
    expect(he('down.title')).toBe('אין תשובה מהשרת.');
    expect(he('down.bodyContinue')).toBe('השרת של Kokonada לא עונה כרגע. אפשר לנסות שוב בעוד רגע, או להמשיך ולסמן רגעים שיישמרו בטלפון ויעלו כשהשרת יחזור. ננסה שוב לבד.');
    expect(he('down.retry')).toBe('לנסות שוב');
    expect(he('down.continue')).toBe('להמשיך בלי שרת');
    expect(he('down.checking')).toBe('בודקים…');
    expect(he('down.stillDown')).toBe('עדיין לא עונה. ננסה שוב לבד בעוד דקה.');
    expect(he('ntf.locked')).toBe('סט פעיל.');
    expect(he('ntf.remindOff')).toBe('לכבות את התזכורת');
    expect(he('ntf.setReadyBody')).toBe('נגיעה פותחת אותו. הוא לא מתחיל לנגן לבד.');
    expect(he('ntf.reqDoneBody')).toBe('הפרטים בתוך האפליקציה.');
  });

  it('English is the prototype\'s dictionary, and the lines it does not have are marked drafted', () => {
    expect(t('crash.title', 'en')).toBe('Something broke in the app.');
    expect(t('update.versions', 'en', { have: '1.0.3', need: '1.1.0' })).toBe('Your version 1.0.3 · required 1.1.0 or later');
    expect(t('down.continue', 'en')).toBe('Continue without the server');
    expect(t('ntf.remindOff', 'en')).toBe('Turn off reminder');
    const drafted = Object.entries(SYSTEM_STRINGS).filter(([, s]) => (s as { enStatus?: string }).enStatus === 'drafted').map(([k]) => k).sort();
    expect(drafted).toEqual(['crash.mail.model', 'crash.mail.version', 'update.pendingDelete', 'update.pendingWithdrawal']);
  });

  it('no maqaf anywhere, and every key is in the app catalog', () => {
    for (const [k, s] of Object.entries(SYSTEM_STRINGS)) {
      expect([k, s.he.includes('\u05be')]).toEqual([k, false]);
      expect(STRINGS[k as keyof typeof STRINGS]).toBe(s);
    }
  });
});
