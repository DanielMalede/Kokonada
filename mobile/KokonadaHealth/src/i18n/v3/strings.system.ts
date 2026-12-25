// The v3 system screens' strings (lane `system`, P13): the crash screen, the update-required screen and the server-down screen
// (V.crash, V.update, V.down; prototype:887-889, actions crashre, mailrep, downretry, downgo). Hebrew is the prototype's,
// character for character, with a plain hyphen where it has a maqaf (U+05BE; the font-coverage guard holds U+05B0-U+05C7 at
// none). English is the prototype's EN dictionary. `{code}`, `{have}`, `{need}` and `{time}` are runtime values: where the
// prototype draws a square-bracket placeholder ([K-7F3A], [1.0.3], [1.1.0], [שעה]) the screen draws the real value without
// the brackets. `enStatus: 'drafted'` marks the lines the prototype has no English for. One spread in strings.ts brings this
// object into STRINGS.
import type { Str } from './strings';

const D = 'drafted' as const;

export const SYSTEM_STRINGS = {
  // ── crash (V.crash) ──────────────────────────────────────────────────────────────────────────────────────
  'crash.title': { he: 'משהו נשבר באפליקציה.', en: 'Something broke in the app.' },
  'crash.body': { he: 'התקלה אצלנו. מה שכבר נשמר בטלפון נשאר שם.', en: 'The problem is on our side. What was already saved on the phone stays there.' },
  'crash.code': { he: 'קוד תקלה: {code}', en: 'Error code: {code}' },
  'crash.reopen': { he: 'לפתוח מחדש', en: 'Reopen' },
  'crash.report': { he: 'לשלוח דיווח במייל', en: 'Send a report by email' },
  'crash.note': { he: 'ייפתח מייל עם קוד התקלה, הגרסה ודגם הטלפון. אפשר לקרוא אותו לפני השליחה. בלי נתוני בריאות ובלי רגעים.', en: 'An email opens with the error code, the version and the phone model. You can read it before sending. No health data and no moments.' },
  'crash.mail.version': { he: 'גרסה', en: 'Version', enStatus: D },
  'crash.mail.model': { he: 'דגם הטלפון', en: 'Phone model', enStatus: D },

  // ── update required (V.update) ───────────────────────────────────────────────────────────────────────────
  'update.title': { he: 'צריך לעדכן את Kokonada.', en: 'Kokonada needs an update.' },
  'update.body': { he: 'הגרסה בטלפון כבר לא עובדת עם השרת. רגעים שנשמרו בטלפון לא יימחקו, והם יעלו אחרי העדכון.', en: 'The version on this phone no longer works with the server. Moments saved on the phone will not be deleted, and they upload after the update.' },
  'update.pendingDelete': { he: 'בקשת המחיקה שממתינה תישלח גם בלי עדכון.', en: 'The deletion request that is waiting will be sent without an update too.', enStatus: D },
  'update.pendingWithdrawal': { he: 'ביטול ההסכמה שממתין יישלח גם בלי עדכון.', en: 'The consent withdrawal that is waiting will be sent without an update too.', enStatus: D },
  'update.versions': { he: 'הגרסה שלך {have} · נדרשת {need} ומעלה', en: 'Your version {have} · required {need} or later' },
  'update.go': { he: 'לעדכון ב-Google Play', en: 'Update on Google Play' },
  'update.support': { he: 'תמיכה', en: 'Support' },

  // ── server down (V.down) and its three kinds of "no answer" ─────────────────────────────────────────────────
  'down.title': { he: 'אין תשובה מהשרת.', en: 'No answer from the server.' },
  'down.body': { he: 'השרת של Kokonada לא עונה כרגע. אפשר לנסות שוב בעוד רגע. ננסה שוב לבד.', en: 'The Kokonada server is not responding right now. You can try again in a moment. We will also keep trying on our own.' },
  'down.bodyContinue': { he: 'השרת של Kokonada לא עונה כרגע. אפשר לנסות שוב בעוד רגע, או להמשיך ולסמן רגעים שיישמרו בטלפון ויעלו כשהשרת יחזור. ננסה שוב לבד.', en: 'The Kokonada server is not responding right now. You can try again in a moment, or carry on and mark moments that are saved on the phone and upload when the server is back. We will also keep trying on our own.' },
  'down.captive.title': { he: 'אין גישה לאינטרנט.', en: 'No internet access.' },
  'down.captive.body': { he: 'הרשת מחוברת, אבל אין גישה לאינטרנט. ברשת של מלון, רכבת או שדה תעופה צריך קודם להתחבר בדפדפן.', en: 'The network is connected, but there is no internet access. On a hotel, train or airport network, sign in through the browser first.' },
  'down.clock.title': { he: 'השעה בטלפון לא נכונה.', en: 'The time on the phone is wrong.' },
  'down.clock.body': { he: 'בגלל זה אי אפשר להתחבר בבטחה. מתקנים בהגדרות › תאריך ושעה, ואז חוזרים.', en: 'Because of this we cannot connect securely. Fix it in Settings › Date and time, then come back.' },
  'down.maint.title': { he: 'Kokonada בתחזוקה.', en: 'Kokonada is under maintenance.' },
  'down.maint.body': { he: 'עד {time}. מה שמסמנים נשמר בטלפון ויעלה אחר כך.', en: 'Until {time}. What you mark is saved on the phone and uploads later.' },
  'down.retry': { he: 'לנסות שוב', en: 'Try again' },
  'down.checking': { he: 'בודקים…', en: 'Checking…' },
  'down.continue': { he: 'להמשיך בלי שרת', en: 'Continue without the server' },
  'down.stillDown': { he: 'עדיין לא עונה. ננסה שוב לבד בעוד דקה.', en: "Still not answering. We'll try again on our own in a minute." },

  // ── the app's Android notifications (prototype:1034-1040, the shade; :619, the lock screen): the words the native layer's
  // NotifTexts and a future reminder, "set is ready" and "request done" posters read. The ongoing notification's title is
  // 'lock.active' and its offer lines are 'offer.*'; these are the words the catalog had none for.
  'ntf.locked': { he: 'סט פעיל.', en: 'A set is on.' },
  'ntf.open': { he: 'לפתוח', en: 'Open' },
  'ntf.stop': { he: 'לעצור את ההצעות', en: 'Stop the offers' },
  'ntf.lastOffer': { he: 'זו ההצעה האחרונה בסט הזה.', en: 'This is the last offer in this set.' },
  'ntf.setReadyBody': { he: 'נגיעה פותחת אותו. הוא לא מתחיל לנגן לבד.', en: "Tap to open it. It doesn't start playing by itself." },
  'ntf.reqDoneBody': { he: 'הפרטים בתוך האפליקציה.', en: 'Details inside the app.' },
  'ntf.remindOff': { he: 'לכבות את התזכורת', en: 'Turn off reminder' },
  'ntf.remindOffToast': { he: 'התזכורת כבויה.', en: 'Reminder off.' },
} satisfies Record<string, Str>;
