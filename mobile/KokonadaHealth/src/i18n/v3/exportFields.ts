// The words of the readable export (prototype L677: "a readable summary in the app's language that explains every field, each
// item marked with its source"). One entry for every field the server's export can hold; the list is the server's own
// (backend/tests/fixtures/export-shape.json), and src/app/__tests__/exportHtml.test.ts fails when a field or a closed value
// has no words. All of it is drafted and waits for the owner, class (c): it names body data and body-state words (T11).
// Where the app already has a word (a style, a context, a body word, a learned sentence), that word is used.
import { STRINGS, type StrKey } from './strings';
import type { Lang } from './t';

export type Pair = readonly [he: string, en: string];
export type SourceKey = 'you' | 'google' | 'spotify' | 'youtube' | 'health_connect' | 'garmin' | 'apple_health' | 'suunto' | 'ble_strap' | 'phone' | 'kokonada' | 'body';
type Values = Readonly<Record<string, Pair>>;
type Field = {
  readonly w: Pair;
  readonly k?: 'date' | 'points' | 'facet';
  /** The words of a closed value: here, or in the app's own catalog under this prefix. */
  readonly v?: Values | string;
  readonly s?: SourceKey;
};
export type Collection = {
  readonly name: string; readonly title: Pair;
  /** Whose values these are, unless a field says otherwise; 'row': the reading names its own source. */
  readonly source: SourceKey | 'row';
  /** Many short rows: one table. */
  readonly table?: true;
  readonly fields: Readonly<Record<string, Field>>;
};
export type Section = { readonly title: StrKey; readonly sub: StrKey; readonly collections: readonly Collection[] };

export const EXPORT_SOURCES: Record<SourceKey, Pair> = {
  you: ['ממך', 'You'], google: ['Google', 'Google'], spotify: ['Spotify', 'Spotify'], youtube: ['YouTube', 'YouTube'],
  health_connect: ['Health Connect', 'Health Connect'], garmin: ['Garmin Connect', 'Garmin Connect'], apple_health: ['Apple Health', 'Apple Health'],
  suunto: ['Suunto', 'Suunto'], ble_strap: ['רצועת דופק (Bluetooth)', 'Heart-rate strap (Bluetooth)'], phone: ['הטלפון', 'The phone'],
  kokonada: ['Kokonada', 'Kokonada'], body: ['Kokonada, לפי קריאות הגוף', 'Kokonada, from body readings'],
};

const f = (he: string, en: string, more: Omit<Field, 'w'> = {}): Field => ({ w: [he, en], ...more });
const d = (he: string, en: string, more: Omit<Field, 'w' | 'k'> = {}): Field => f(he, en, { k: 'date', ...more });

const YES_NO: Values = { true: ['כן', 'Yes'], false: ['לא', 'No'] };
const VARIETY: Values = {
  very_close: ['קרוב מאוד למוכר', 'Very close to what you know'], close: ['קרוב למוכר', 'Close to what you know'], middle: ['באמצע', 'In the middle'],
  varied: ['מגוון', 'Varied'], very_varied: ['מגוון מאוד', 'Very varied'],
};
const ACTIVITY: Values = {
  resting: ['מנוחה', 'Resting'], walking: ['הליכה', 'Walking'], running: ['ריצה', 'Running'], cycling: ['רכיבה', 'Cycling'],
  swimming: ['שחייה', 'Swimming'], strength: ['אימון כוח', 'Strength training'], unknown: ['לא ידוע', 'Unknown'],
};
const PROVIDER: Values = {
  garmin: EXPORT_SOURCES.garmin, apple_health: EXPORT_SOURCES.apple_health, health_connect: EXPORT_SOURCES.health_connect,
  suunto: EXPORT_SOURCES.suunto, ble_strap: EXPORT_SOURCES.ble_strap,
};
const MUSIC: Values = { spotify: ['Spotify', 'Spotify'], youtube: ['YouTube', 'YouTube'], youtube_music: ['YouTube', 'YouTube'] };
const SIGN_IN: Values = { google: ['Google', 'Google'], apple: ['Apple', 'Apple'], password: ['מייל וסיסמה', 'Email and password'] };
const HRV_METHOD: Values = { sdnn: ['SDNN', 'SDNN'], rmssd: ['RMSSD', 'RMSSD'] };
const METRIC: Values = {
  heart_rate: ['דופק', 'Heart rate'], resting_heart_rate: ['דופק במנוחה', 'Resting heart rate'], restingHeartRate: ['דופק במנוחה', 'Resting heart rate'],
  hrv: ['HRV (שונות הדופק)', 'HRV (heart-rate variability)'], respirationRate: ['קצב נשימה', 'Breathing rate'], spO2: ['חמצן בדם', 'Blood oxygen'],
  bodyBattery: ['Body Battery', 'Body Battery'], stressLevel: ['רמת לחץ של Garmin', 'Garmin stress level'],
  sleep_deep: ['שינה עמוקה', 'Deep sleep'], sleep_light: ['שינה קלה', 'Light sleep'], sleep_rem: ['שנת REM', 'REM sleep'],
};
const DIRECTION: Values = { up: ['למעלה', 'Up'], down: ['למטה', 'Down'] };
const BAND: Values = { resting: ['נמוך', 'Low'], active: ['אמצעי', 'Middle'], peak: ['גבוה', 'High'] };

/** In the JSON alone: record numbers, format versions and other values that mean something only to the system. */
export const EXPORT_TECHNICAL: Record<string, Pair> = {
  _id: ['מספר הרשומה', 'The record\'s number'],
  id: ['מספר הרשומה, שוב, כטקסט', 'The record\'s number again, as text'],
  userId: ['מספר החשבון שלך', 'Your account\'s number'],
  __v: ['מספר גרסה פנימי של הרשומה', 'An internal version number of the record'],
  v: ['גרסת המבנה של הרשומה', 'The version of the record\'s structure'],
  'plan.v': ['גרסת המבנה של התוכנית', 'The version of the plan\'s structure'],
  'library._id': ['מספר השורה בספרייה', 'The number of the library row'],
};

const ZONE = (n: number): Record<string, Field> => ({
  [`hrZones.zone${n}.label`]: f(`אזור דופק ${n}: שם`, `Heart-rate zone ${n}: name`),
  [`hrZones.zone${n}.minBpm`]: f(`אזור דופק ${n}: מתחיל ב (פעימות בדקה)`, `Heart-rate zone ${n}: from (beats per minute)`),
  [`hrZones.zone${n}.maxBpm`]: f(`אזור דופק ${n}: מגיע עד (פעימות בדקה)`, `Heart-rate zone ${n}: to (beats per minute)`),
  [`hrZones.zone${n}.percentOfMax`]: f(`אזור דופק ${n}: אחוז מהדופק המרבי`, `Heart-rate zone ${n}: share of the maximum heart rate`),
});
const CUSUM = (k: string, he: string, en: string): Record<string, Field> => ({
  [`cusum.${k}.cPlus`]: f(`${he}: כמה הצטבר מעל הרגיל שלך`, `${en}: how much has built up above your usual`),
  [`cusum.${k}.cMinus`]: f(`${he}: כמה הצטבר מתחת לרגיל שלך`, `${en}: how much has built up below your usual`),
  [`cusum.${k}.flagged`]: f(`${he}: סומן שינוי לעומת הרגיל שלך`, `${en}: marked as a change from your usual`, { v: YES_NO }),
  [`cusum.${k}.direction`]: f(`${he}: כיוון השינוי`, `${en}: which way it changed`, { v: DIRECTION }),
  [`cusum.${k}.referenceDays`]: f(`${he}: מספר הימים להשוואה`, `${en}: how many days it is compared with`),
});

const USER: Collection = {
  name: 'user', title: ['החשבון', 'The account'], source: 'you',
  fields: {
    email: f('כתובת המייל', 'Email address'), displayName: f('השם', 'Name'), avatarUrl: f('כתובת התמונה', 'Address of the picture'),
    ssoProvider: f('דרך הכניסה', 'How you sign in', { v: SIGN_IN }), musicProvider: f('שירות המוזיקה', 'Music service', { v: MUSIC }),
    spotifyLinkedAt: d('Spotify חובר לחשבון', 'Spotify linked to the account', { s: 'spotify' }),
    emailVerified: f('כתובת המייל אומתה', 'Email address confirmed', { s: 'kokonada', v: YES_NO }), emailVerifiedAt: d('כתובת המייל אומתה בתאריך', 'Email address confirmed on', { s: 'kokonada' }),
    signupPendingAt: d('ההרשמה התחילה ועוד לא הושלמה', 'Sign-up started and not finished', { s: 'kokonada' }),
    activeDeviceId: f('מספר ההתקנה של הטלפון הפעיל', 'Installation number of the active phone', { s: 'phone' }),
    ssoId: f('המזהה שלך בכניסה', 'Your sign-in identifier', { s: 'kokonada' }),
    spotifyScopes: f('מה הרשית ל-Spotify לעשות', 'What you allowed Spotify to do', { s: 'spotify' }), spotifyRevocationErasedAt: d('Spotify ניתק את הגישה והמידע ממנו נמחק', 'Spotify cut the access and what came from it was erased', { s: 'spotify' }),
    'watchToken.createdAt': d('השעון חובר לחשבון', 'The watch was paired with the account', { s: 'kokonada' }), 'watchToken.lastSeenAt': d('השעון התחבר לאחרונה', 'The watch last connected', { s: 'kokonada' }),
    wearableProvider: f('מקור נתוני הגוף', 'Source of body data', { v: PROVIDER }), garminUserId: f('מספר החשבון ב-Garmin', 'Garmin account number', { s: 'garmin' }),
    'entitlements.tier': f('סוג החשבון', 'Account type', { s: 'kokonada', v: { free: ['חינם', 'Free'], premium: ['בתשלום', 'Paid'] } }),
    'entitlements.source': f('איך נפתח החשבון בתשלום', 'How the paid account was opened', { s: 'kokonada', v: { revenuecat: ['רכישה בחנות', 'A store purchase'], manual: ['פתחנו אותו', 'We opened it'] } }),
    'entitlements.currentPeriodEnd': d('החשבון בתשלום בתוקף עד', 'The paid account runs until', { s: 'kokonada' }), 'entitlements.updatedAt': d('סוג החשבון עודכן', 'Account type updated', { s: 'kokonada' }),
    createdAt: d('החשבון נפתח', 'Account opened', { s: 'kokonada' }),
  },
};
const IDENTITIES: Collection = {
  name: 'identities', title: ['דרכי הכניסה לחשבון', 'Ways to sign in'], source: 'kokonada',
  fields: {
    provider: f('דרך הכניסה', 'Way to sign in', { v: SIGN_IN }), providerUserId: f('המספר או הכתובת שלך שם', 'Your number or address there'),
    email: f('כתובת המייל', 'Email address'), emailVerified: f('הכתובת אומתה', 'The address was verified', { v: YES_NO }),
    signupPendingAt: d('ההרשמה התחילה ועוד לא אושרה', 'Sign-up started and not yet confirmed'), lastLoginAt: d('כניסה אחרונה', 'Last sign-in'),
    createdAt: d('נוספה', 'Added'), updatedAt: d('עודכנה', 'Updated'),
  },
};
const EMAIL_CHANGES: Collection = {
  name: 'emailchanges', title: ['שינויים של כתובת המייל', 'Changes of the email address'], source: 'you',
  fields: {
    oldEmail: f('הכתובת הקודמת', 'Previous address'), newEmail: f('הכתובת החדשה', 'New address'), createdAt: d('ביקשת לשנות', 'You asked for the change'),
    confirmedAt: d('השינוי אושר', 'The change was confirmed'), undoUntil: d('אפשר לבטל עד', 'It can be undone until', { s: 'kokonada' }), undoneAt: d('השינוי בוטל', 'The change was undone'),
  },
};
const CONSENTS: Collection = {
  name: 'consentrecords', title: ['ההסכמות', 'Consents'], source: 'you',
  fields: {
    purpose: f('למה ההסכמה', 'What the consent is for', { v: { health_biometric_processing: ['עיבוד נתוני גוף', 'Processing body data'] } }),
    consentVersion: f('גרסת הנוסח', 'Version of the text'), dataCategories: f('סוגי הנתונים', 'Kinds of data'),
    status: f('ההסכמה', 'The consent', { v: { granted: ['ניתנה', 'Given'], withdrawn: ['בוטלה', 'Withdrawn'] } }),
    grantedAt: d('ניתנה בתאריך', 'Given on'), withdrawnAt: d('בוטלה בתאריך', 'Withdrawn on'), appVersion: f('גרסת האפליקציה', 'App version', { s: 'phone' }),
    locale: f('שפת הנוסח', 'Language of the text', { s: 'phone' }), withdrawsGrantId: f('הביטול הוא של הרשומה', 'The withdrawal is of the record', { s: 'kokonada' }),
    clientAt: d('השעה בטלפון', 'Time on the phone', { s: 'phone' }), deviceId: f('מספר ההתקנה בטלפון', 'Number of the installation on the phone', { s: 'phone' }),
    idemKey: f('מספר הבקשה, כדי שלא תירשם פעמיים', 'Number of the request, so it is not recorded twice', { s: 'phone' }),
    'erasure.state': f('מחיקת נתוני הגוף אחרי הביטול', 'Erasing the body data after the withdrawal', { s: 'kokonada', v: { done: ['הושלמה', 'Done'], pending: ['בתהליך', 'In progress'] } }),
    'erasure.at': d('המחיקה עודכנה', 'The erasure was updated', { s: 'kokonada' }), 'erasure.failed': f('חלקים שהמחיקה שלהם תנוסה שוב', 'Parts whose erasure will be tried again', { s: 'kokonada' }),
    supersededTarget: f('הסכמה חדשה כבר החליפה את הקודמת כשהביטול הגיע', 'A newer consent had already replaced it when the withdrawal arrived', { s: 'kokonada', v: YES_NO }),
    createdAt: d('נרשמה', 'Recorded', { s: 'kokonada' }), updatedAt: d('עודכנה', 'Updated', { s: 'kokonada' }),
  },
};
const MOMENTS: Collection = {
  name: 'moments', title: ['הרגעים', 'Moments'], source: 'you',
  fields: {
    kind: f('סוג הרגע', 'Kind of moment', { v: { set: ['סט של מוזיקה', 'A music set'], note: ['רגע בלי מוזיקה', 'A moment without music'] } }),
    clientId: f('מספר הרגע בטלפון', 'Number of the moment on the phone', { s: 'phone' }), createdAt: d('התחיל', 'Started', { s: 'kokonada' }), endedAt: d('הסתיים', 'Ended', { s: 'kokonada' }),
    status: f('מצב', 'State', { s: 'kokonada', v: { playing: ['מתנגן', 'Playing'], ended: ['הסתיים', 'Ended'] } }),
    taps: f('הנקודות שסימנת', 'The points you marked', { k: 'points' }), contextKey: f('ההקשר', 'Context', { v: 'ctx.' }),
    'plan.setLenMin': f('אורך הסט (דקות)', 'Set length (minutes)'), 'plan.dir': f('לאן הסט הולך', 'Where the set goes', { v: 'dir.' }), 'plan.variety': f('גיוון', 'Variety', { v: VARIETY }),
    'plan.line.start': f('אנרגיית השירים בתחילת הסט, מ-0 עד 1', 'Energy of the tracks at the start of the set, 0 to 1', { s: 'kokonada' }),
    'plan.line.end': f('אנרגיית השירים בסוף הסט, מ-0 עד 1', 'Energy of the tracks at the end of the set, 0 to 1', { s: 'kokonada' }),
    'plan.line.shape': f('מהלך האנרגיה לאורך הסט', 'How the energy moves through the set', { s: 'kokonada', v: { flat: ['ישר', 'Level'], ease_down: ['יורד בהדרגה', 'Goes down gradually'], ease_up: ['עולה בהדרגה', 'Goes up gradually'], auto: ['Kokonada בחרה', 'Kokonada chose'] } }),
    'plan.styles': f('סגנונות שביקשת', 'Styles you asked for', { v: 'style.' }), 'plan.excludeStyles': f('סגנונות שביקשת בלי', 'Styles you asked to leave out', { v: 'style.' }),
    'plan.noLearn': f('ביקשת לא ללמוד מהסט', 'You asked not to learn from the set', { v: YES_NO }), 'plan.fitAskDrawn': f('הסט נבחר לשאלה "התאים?"', 'The set was picked for the question "Did it fit?"', { s: 'kokonada', v: YES_NO }),
    'plan.consentGrantId': f('רשומת ההסכמה שהייתה בתוקף', 'The consent record in force', { s: 'kokonada' }), 'plan.lang': f('שפת האפליקציה', 'App language', { s: 'phone', v: { he: ['עברית', 'Hebrew'], en: ['אנגלית', 'English'] } }),
    'plan.source.kind': f('איך הסט התחיל', 'How the set began', { v: { next: ['סט חדש', 'A new set'], repeat: ['חזרה על רגע קודם', 'An earlier moment again'] } }),
    'plan.source.fromMomentId': f('הרגע שעליו הסט חוזר', 'The moment it repeats', { s: 'kokonada' }), 'plan.builtAt': d('הסט נבנה', 'The set was built', { s: 'kokonada' }),
    provider: f('שירות המוזיקה', 'Music service', { s: 'kokonada', v: MUSIC }), tz: f('אזור הזמן של הטלפון באותו רגע', 'The phone\'s time zone at that moment', { s: 'phone' }),
    'answers.fit': f('"התאים?"', '"Did it fit?"', { v: 'fit.' }), 'answers.reasons': f('הסיבות שסימנת', 'The reasons you marked', { v: 'why.' }),
    'answers.howNow': f('הנקודה של סוף הסט', 'The end-of-set point', { k: 'points' }), 'answers.mode': f('איך ניתן המשוב', 'How the answer was given', { v: { asked: ['תשובה לשאלה', 'You answered the question'], volunteered: ['מיוזמתך', 'You gave it yourself'] } }),
    'answers.answeredAt': d('המשוב ניתן', 'The feedback was given'), 'offers.shownCount': f('כמה הצעות לפי הדופק הוצגו', 'How many heart-rate offers were shown', { s: 'body' }),
    'offers.declinedDirs': f('הצעות שדחית', 'Offers you turned down', { v: { softer: ['רך יותר', 'Softer'], livelier: ['חי יותר', 'Livelier'], slower_rise: ['עלייה איטית יותר', 'A slower rise'] } }),
    'offers.lastShownAtTrack': f('השיר שבו הוצגה ההצעה האחרונה (הראשון הוא 0)', 'The track at which the last offer was shown (the first is 0)', { s: 'body' }),
  },
};
const MOMENT_ROWS: Collection = {
  name: 'momentrows', title: ['מה השתנה בדרך', 'What changed along the way'], source: 'kokonada',
  fields: {
    momentId: f('הרגע', 'The moment'),
    src: f('מאיפה השינוי', 'Where the change came from', { v: { user: ['ממך', 'You'], hr: ['מהדופק', 'Your heart rate'] } }),
    kind: f('מה קרה', 'What happened', {
      v: {
        steer: ['ביקשת "רך יותר" או "חי יותר"', 'You asked for "Softer" or "Livelier"'], offer_accepted: ['אישרת הצעה לפי הדופק', 'You accepted a heart-rate offer'],
        offer_declined: ['דחית הצעה לפי הדופק', 'You turned down a heart-rate offer'], offer_unanswered: ['הצעה לפי הדופק לא נענתה', 'A heart-rate offer was not answered'],
        start_offer_accepted: ['אישרת הצעה בתחילת הסט', 'You accepted an offer at the start of the set'], start_offer_declined: ['דחית הצעה בתחילת הסט', 'You turned down an offer at the start of the set'],
        source_lost: ['מקור הדופק התנתק', 'The heart-rate source disconnected'], strap_settled: ['הרצועה התייצבה', 'The strap settled'], body_state: ['מילת מצב הגוף השתנתה', 'The body-state word changed'],
        hr_live: ['התחילו להגיע קריאות דופק', 'Heart-rate readings began to arrive'],
      },
    }),
    d: f('לאן האנרגיה זזה', 'Which way the energy moved', { v: { '-1': ['רך יותר', 'Softer'], '1': ['חי יותר', 'Livelier'] } }), bodyState: f('מילת מצב הגוף, הערכה אוטומטית', 'Body-state word, an automatic estimate', { v: 'body.', s: 'body' }),
    source: f('מאיפה הגיע הדופק', 'Where the heart rate came from', { s: 'phone', v: { ble_strap: EXPORT_SOURCES.ble_strap, health_connect: EXPORT_SOURCES.health_connect } }),
    at: d('מתי', 'When'), atTrack: f('באיזה שיר (הראשון הוא 0)', 'At which track (the first is 0)'),
    changed: f('האם השירים הבאים השתנו', 'Whether the songs that follow changed', { v: YES_NO }), expiresAt: d('נמחק בתאריך', 'Deleted on'),
  },
};
const LEARNING: Collection = {
  name: 'learningrows', title: ['מה Kokonada למדה', 'What Kokonada has learned'], source: 'kokonada',
  fields: {
    facetKey: f('מה נלמד', 'What was learned', { k: 'facet' }), momentId: f('מאיזה רגע', 'From which moment'), value: f('הכיוון והעוצמה, ממינוס 1 (רך) עד 1 (חי)', 'Direction and strength, from -1 (softer) to 1 (livelier)'),
    weight: f('כמה זה משפיע, מ-0 עד 1', 'How much it counts, 0 to 1'),
    kind: f('ממה נלמד', 'What it was learned from', { v: { plan: ['ממה שבחרת לסט', 'What you chose for the set'], steer: ['מ"רך יותר" ומ"חי יותר"', '"Softer" and "Livelier"'], answer: ['מהמשוב שלך', 'Your feedback'], hr: ['מהדופק בזמן הסט', 'Your heart rate during the set'] } }),
    asked: f('ענית לשאלה שהוצגה', 'You answered a question that was shown', { v: YES_NO }), createdAt: d('נלמד בתאריך', 'Learned on'), expiresAt: d('נמחק בתאריך', 'Deleted on'),
  },
};
const REWARDS: Collection = {
  name: 'rewardevents', title: ['משוב מצטבר על סטים', 'Feedback on sets, added up'], source: 'kokonada',
  fields: {
    'bucket.stateDomain': f('סוג המצב', 'Kind of state', { s: 'body', v: { rest: ['מנוחה', 'Rest'], stress: ['לחץ', 'Stress'], focus: ['מיקוד', 'Focus'], movement: ['תנועה', 'Movement'], rhythm: ['קצב היום', 'Rhythm of the day'], emotional: ['רגש', 'Emotion'] } }),
    'bucket.targetBand': f('רמת האנרגיה שביקשו מהמוזיקה', 'Energy level asked of the music', { v: BAND }), 'bucket.hourBin': f('חלק היממה, לפי מספר', 'Part of the day, by number'),
    rewardSum: f('סכום המשוב', 'Sum of the feedback'), count: f('מספר הפעמים', 'How many times'),
    'novelty.alpha': f('כמה מוזיקה חדשה התקבלה', 'How often new music was welcome'), 'novelty.beta': f('כמה מוזיקה חדשה לא התקבלה', 'How often new music was not welcome'), updatedAt: d('עודכן', 'Updated'),
  },
};
const WEIGHTS: Collection = {
  name: 'personalweights', title: ['מה משפיע יותר על הבחירה בשבילך', 'What counts more when choosing for you'], source: 'kokonada',
  fields: {
    'deltas.taste': f('הטעם שלך: תוספת או הפחתה', 'Your taste: added or taken off'), 'deltas.feature': f('אופי השיר: תוספת או הפחתה', 'Character of the track: added or taken off'),
    'deltas.genre': f('הסגנון: תוספת או הפחתה', 'Style: added or taken off'), 'deltas.rotation': f('חזרה על שירים: תוספת או הפחתה', 'Repeating tracks: added or taken off'),
    updates: f('כמה פעמים עודכן', 'How many times it was updated'), updatedAt: d('עודכן', 'Updated'),
  },
};
const NEXT_PLAN: Collection = {
  name: 'nextplans', title: ['הגדרות המוזיקה והסט הבא', 'Music settings and the next set'], source: 'you',
  fields: {
    planVersion: f('מספר השמירה', 'Number of the save', { s: 'kokonada' }), 'persistent.setLenMin': f('אורך הסט (דקות)', 'Set length (minutes)'), 'persistent.dir': f('לאן הסט הולך', 'Where the set goes', { v: 'dir.' }),
    'persistent.variety': f('גיוון', 'Variety', { v: VARIETY }), 'persistent.styles': f('סגנונות', 'Styles', { v: 'style.' }), 'persistent.excludeStyles': f('סגנונות בחוץ', 'Styles left out', { v: 'style.' }),
    'oneShot.styles': f('סגנונות לסט הבא בלבד', 'Styles for the next set only', { v: 'style.' }), 'oneShot.noLearn': f('לא ללמוד מהסט הבא', 'Do not learn from the next set', { v: YES_NO }), updatedAt: d('עודכן', 'Updated', { s: 'kokonada' }),
  },
};
const MOMENT_TRACKS: Collection = {
  name: 'momenttracks', title: ['השירים שהתנגנו ברגעים', 'Tracks that played in moments'], source: 'spotify',
  fields: {
    momentId: f('הרגע', 'The moment', { s: 'kokonada' }), provider: f('שירות המוזיקה', 'Music service', { s: 'kokonada', v: MUSIC }),
    'tracks.id': f('מספר השיר בשירות המוזיקה. את שמו אנחנו לא שומרים', 'The track\'s number at the music service. We do not keep its name'), createdAt: d('נרשם', 'Recorded', { s: 'kokonada' }), expiresAt: d('נמחק בתאריך', 'Deleted on', { s: 'kokonada' }),
  },
};
/** H-13 (BE-843): the sentences you reported, named by their key; the value reads as the sentence the app showed. */
const SENTENCE_KEYS = ['rcpt.head.auto', 'rcpt.head.autoNone', 'rcpt.head.bleWarm', 'rcpt.head.stay', 'rcpt.head.down', 'rcpt.head.up'] as const;
const SENTENCE_REPORTS: Collection = {
  name: 'sentencereports', title: ['דיווחים על משפטים', 'Sentence reports'], source: 'you',
  fields: {
    momentId: f('הרגע', 'The moment', { s: 'kokonada' }),
    sentenceKey: f('המשפט שדיווחת עליו', 'The sentence you reported', { v: Object.fromEntries(SENTENCE_KEYS.map((k) => [k, [STRINGS[k].he, STRINGS[k].en] as Pair])) }),
    reason: f('הסיבה', 'The reason', { v: 'aireport.' }),
    lang: f('שפת האפליקציה', 'App language', { s: 'phone', v: { he: ['עברית', 'Hebrew'], en: ['אנגלית', 'English'] } }),
    createdAt: d('דווח', 'Reported', { s: 'kokonada' }), expiresAt: d('נמחק בתאריך', 'Deleted on', { s: 'kokonada' }),
  },
};
const SESSIONS: Collection = {
  name: 'playlistsessions', title: ['סטים מגרסאות קודמות של האפליקציה', 'Sets from earlier versions of the app'], source: 'kokonada',
  fields: {
    'emotionTaps.x': f('נקודה שסימנת: נעימות, ממינוס 1 עד 1', 'A point you marked: pleasantness, -1 to 1', { s: 'you' }), 'emotionTaps.y': f('נקודה שסימנת: אנרגיה, ממינוס 1 עד 1', 'A point you marked: energy, -1 to 1', { s: 'you' }),
    contextPrompt: f('מה שכתבת', 'What you wrote', { s: 'you' }), 'biometricSnapshot.heartRate': f('דופק בתחילת הסט (פעימות בדקה)', 'Heart rate at the start of the set (beats per minute)', { s: 'body' }),
    'biometricSnapshot.activity': f('פעילות בתחילת הסט', 'Activity at the start of the set', { s: 'body', v: ACTIVITY }), moodKey: f('מצב הרוח שהסט נבנה לפיו', 'The mood the set was built by'),
    targetBpm: f('קצב השירים שביקשנו (פעימות בדקה)', 'Tempo asked of the tracks (beats per minute)'), targetGenres: f('סגנונות שביקשנו', 'Styles asked for'),
    targetValence: f('נעימות השירים שביקשנו, מ-0 עד 1', 'Pleasantness asked of the tracks, 0 to 1'), targetEnergy: f('אנרגיית השירים שביקשנו, מ-0 עד 1', 'Energy asked of the tracks, 0 to 1'),
    musicProvider: f('שירות המוזיקה', 'Music service', { v: MUSIC }), externalPlaylistId: f('מספר הפלייליסט בשירות המוזיקה', 'Number of the playlist at the music service', { s: 'spotify' }),
    trackIds: f('מספרי השירים בשירות המוזיקה', 'Numbers of the tracks at the music service', { s: 'spotify' }), trackKeys: f('זיהוי השירים אצלנו', 'How we identify the tracks'),
    'trackSummary.id': f('שיר: מספר', 'Track: number', { s: 'spotify' }), 'trackSummary.title': f('שיר: שם', 'Track: name', { s: 'spotify' }), 'trackSummary.artist': f('שיר: אמן', 'Track: artist', { s: 'spotify' }),
    skipCount: f('כמה שירים דילגת', 'How many tracks you skipped', { s: 'you' }), recalibrated: f('הסט כוון מחדש באמצע', 'The set was adjusted midway', { v: YES_NO }),
    llmCacheKey: f('מספר של תשובה שמורה משירות ה-AI', 'Number of a saved answer from the AI service'), isFallback: f('הסט נבנה בלי שירות ה-AI', 'The set was built without the AI service', { v: YES_NO }),
    createdAt: d('נוצר', 'Created'), updatedAt: d('עודכן', 'Updated'),
  },
};
const SERVES: Collection = {
  name: 'serveevents', title: ['שירים שהוצעו, כדי לא לחזור עליהם', 'Tracks offered, so they are not repeated'], source: 'kokonada',
  fields: {
    canonicalKey: f('זיהוי השיר', 'How the track is identified', { s: 'spotify' }), moodKey: f('מצב הרוח שהסט נבנה לפיו', 'The mood the set was built by'),
    'bioState.tempoBand': f('טווח הדופק, בלי המספר', 'Heart-rate range, without the number', { s: 'body', v: BAND }), 'bioState.activity': f('הפעילות', 'Activity', { s: 'body', v: ACTIVITY }),
    sessionId: f('מספר הסט', 'Number of the set'), servedAt: d('הוצע בתאריך', 'Offered on'),
  },
};
const PROFILE: Collection = {
  name: 'musicprofiles', title: ['פרופיל המוזיקה', 'Music profile'], source: 'spotify',
  fields: {
    acousticness: f('כמה אקוסטי, מ-0 עד 1', 'How acoustic, 0 to 1'), danceability: f('כמה מתאים לריקוד, מ-0 עד 1', 'How good for dancing, 0 to 1'), energy: f('אנרגיה, מ-0 עד 1', 'Energy, 0 to 1'),
    valence: f('נעימות, מ-0 עד 1', 'Pleasantness, 0 to 1'), instrumentalness: f('כמה בלי שירה, מ-0 עד 1', 'How far without singing, 0 to 1'), tempoBaseline: f('הקצב הרגיל (פעימות בדקה)', 'Usual tempo (beats per minute)'),
    topGenres: f('הסגנונות המובילים', 'Top styles'), topArtists: f('האמנים המובילים', 'Top artists'), genreSet: f('כל הסגנונות', 'All styles'), knownArtistIds: f('מספרי האמנים המוכרים לך', 'Numbers of the artists you know'),
    'library.id': f('שיר: מספר', 'Track: number'), 'library.provider': f('שיר: שירות המוזיקה', 'Track: music service', { v: MUSIC }), 'library.isrc': f('שיר: קוד ההקלטה', 'Track: recording code'),
    'library.canonicalKey': f('שיר: זיהוי אצלנו', 'Track: how we identify it', { s: 'kokonada' }), 'library.name': f('שיר: שם', 'Track: name'), 'library.uri': f('שיר: כתובת', 'Track: address'),
    'library.tempo': f('שיר: קצב', 'Track: tempo'), 'library.energy': f('שיר: אנרגיה, מ-0 עד 1', 'Track: energy, 0 to 1'), 'library.valence': f('שיר: נעימות, מ-0 עד 1', 'Track: pleasantness, 0 to 1'),
    'library.acousticness': f('שיר: כמה אקוסטי, מ-0 עד 1', 'Track: how acoustic, 0 to 1'), 'library.danceability': f('שיר: כמה מתאים לריקוד, מ-0 עד 1', 'Track: how good for dancing, 0 to 1'),
    'library.genres': f('שיר: סגנונות', 'Track: styles'), 'library.artist': f('שיר: אמן', 'Track: artist'), 'library.artistIds': f('שיר: מספרי האמנים', 'Track: numbers of the artists'),
    'library.popularity': f('שיר: פופולריות, מ-0 עד 100', 'Track: popularity, 0 to 100'), 'library.affinity': f('שיר: כמה הוא קרוב לטעם שלך', 'Track: how close it is to your taste', { s: 'kokonada' }), 'library.lastSeenAt': d('שיר: הפעם האחרונה', 'Track: last time'),
    lastAnalyzed: d('נבדק לאחרונה', 'Last checked', { s: 'kokonada' }), createdAt: d('נוצר', 'Created', { s: 'kokonada' }), updatedAt: d('עודכן', 'Updated', { s: 'kokonada' }),
  },
};
const UNCLASSIFIED: Collection = {
  name: 'unclassifiedtracks', title: ['שירים שעוד לא סווגו', 'Tracks not sorted yet'], source: 'kokonada',
  fields: {
    track: f('השיר, כמו שהגיע משירות המוזיקה', 'The track, as the music service sent it', { s: 'spotify' }), reason: f('למה לא סווג', 'Why it was not sorted'), attempts: f('כמה ניסיונות', 'How many tries'),
    createdAt: d('נרשם', 'Recorded'), lastAttemptAt: d('ניסיון אחרון', 'Last try'), nextAttemptAt: d('הניסיון הבא', 'Next try'),
  },
};
const HEART: Collection = {
  name: 'biometriclogs', title: ['דופק', 'Heart rate'], source: 'row', table: true,
  fields: {
    recordedAt: d('נמדד', 'Measured'), heartRate: f('דופק (פעימות בדקה)', 'Heart rate (beats per minute)'), activity: f('פעילות', 'Activity', { v: ACTIVITY }), source: f('מקור', 'Source', { v: PROVIDER }),
    tzOffsetMinutes: f('הפרש השעון מ-UTC בזמן המדידה (דקות)', 'Clock offset from UTC when it was measured (minutes)'),
  },
};
const SAMPLES: Collection = {
  name: 'healthsamples', title: ['קריאות מאפליקציית הבריאות', 'Readings from the health app'], source: 'row', table: true,
  fields: {
    startAt: d('התחילה', 'Started'), endAt: d('הסתיימה', 'Ended'), metric: f('מה נמדד', 'What was measured', { v: METRIC }), value: f('הערך', 'Value'), unit: f('יחידה', 'Unit'), source: f('מקור', 'Source', { v: PROVIDER }),
    method: f('שיטת חישוב ה-HRV', 'How HRV was worked out', { v: HRV_METHOD }), tzOffsetMinutes: f('הפרש השעון מ-UTC (דקות)', 'Clock offset from UTC (minutes)'),
    state: f('הקריאה', 'The reading', { v: { active: ['קיימת', 'Kept'], deleted: ['נמחקה במקור', 'Deleted at the source'] } }), projectionState: f('שימוש בחישובים', 'Use in calculations', { v: { pending: ['ממתין', 'Waiting'], applied: ['נעשה', 'Done'] } }),
    ingestState: f('שמירה אצלנו', 'Saving with us', { v: { staged: ['בתהליך', 'In progress'], committed: ['הושלמה', 'Done'] } }), connectionVersion: f('מספר החיבור למקור', 'Number of the connection to the source'),
    deletedAt: d('נמחקה', 'Deleted'), expiresAt: d('תימחק בתאריך', 'Deleted on'), createdAt: d('נרשמה', 'Recorded'), updatedAt: d('עודכנה', 'Updated'),
  },
};
const VITALS: Collection = {
  name: 'vitalsamples', title: ['מדדי גוף נוספים', 'Other body measures'], source: 'row', table: true,
  fields: {
    recordedAt: d('נמדד', 'Measured'), metric: f('מה נמדד', 'What was measured', { v: METRIC }), value: f('הערך', 'Value'), source: f('מקור', 'Source', { v: PROVIDER }),
    hrvMethod: f('שיטת חישוב ה-HRV', 'How HRV was worked out', { v: HRV_METHOD }), tzOffsetMinutes: f('הפרש השעון מ-UTC (דקות)', 'Clock offset from UTC (minutes)'),
  },
};
const BODY_PROFILE: Collection = {
  name: 'medicalprofiles', title: ['סיכום נתוני הגוף', 'Summary of body data'], source: 'body',
  fields: {
    healthProjectionProvider: f('אפליקציית הבריאות שממנה חושב הסיכום', 'The health app the summary comes from', { v: PROVIDER }), healthProjectionConnectionVersion: f('מספר החיבור למקור', 'Number of the connection to the source'),
    restingHeartRate: f('דופק במנוחה (פעימות בדקה)', 'Resting heart rate (beats per minute)'), maxHeartRate: f('דופק מרבי (פעימות בדקה)', 'Maximum heart rate (beats per minute)'),
    ...ZONE(1), ...ZONE(2), ...ZONE(3), ...ZONE(4), ...ZONE(5),
    'activityBaselines.activity': f('הרגיל שלך בפעילות', 'Your usual in an activity', { v: ACTIVITY }), 'activityBaselines.avgHR': f('הדופק הממוצע בה (פעימות בדקה)', 'Average heart rate in it (beats per minute)'), 'activityBaselines.sampleCount': f('מספר הקריאות שלה', 'How many readings it comes from'),
    fitnessLevel: f('רמת כושר משוערת', 'Estimated fitness level', { v: { sedentary: ['מעט תנועה', 'Little movement'], moderate: ['בינונית', 'Moderate'], active: ['פעילה', 'Active'], athletic: ['ספורטיבית', 'Athletic'] } }),
    hrv: f('HRV, שונות הדופק (אלפיות שנייה)', 'HRV, heart-rate variability (milliseconds)'), respirationRate: f('קצב נשימה (נשימות בדקה)', 'Breathing rate (breaths per minute)'), spO2: f('חמצן בדם (אחוזים)', 'Blood oxygen (percent)'),
    stepsPerMinute: f('צעדים בדקה', 'Steps per minute'), accelerometerVariance: f('כמות התנועה של המכשיר', 'How much the device moved'), gpsVelocityKmh: f('מהירות (קילומטרים בשעה)', 'Speed (kilometres per hour)'),
    'sleepStages.rem': f('שנת REM', 'REM sleep'), 'sleepStages.deep': f('שינה עמוקה', 'Deep sleep'), 'sleepStages.light': f('שינה קלה', 'Light sleep'),
    dailyReadiness: f('מוכנות יומית', 'Daily readiness'), bodyBattery: f('Body Battery', 'Body Battery', { s: 'garmin' }),
    'lastNightSleep.deep': f('הלילה האחרון: שינה עמוקה (דקות)', 'Last night: deep sleep (minutes)'), 'lastNightSleep.light': f('הלילה האחרון: שינה קלה (דקות)', 'Last night: light sleep (minutes)'),
    'lastNightSleep.rem': f('הלילה האחרון: שנת REM (דקות)', 'Last night: REM sleep (minutes)'), 'lastNightSleep.date': d('הלילה האחרון: תאריך', 'Last night: date'), sleepUpdatedAt: d('נתוני השינה עודכנו', 'Sleep data updated'),
    bluetoothAudioConnected: f('אוזניות או רמקול Bluetooth מחוברים', 'Bluetooth headphones or speaker connected', { s: 'phone', v: YES_NO }), screenOn: f('המסך דלוק', 'Screen on', { s: 'phone', v: YES_NO }),
    timeOfDay: f('חלק היום', 'Part of the day', { s: 'phone', v: { morning: ['בוקר', 'Morning'], afternoon: ['צהריים', 'Afternoon'], evening: ['ערב', 'Evening'], night: ['לילה', 'Night'] } }),
    'stateVector.status': f('מצב הגוף, הערכה אוטומטית', 'Body state, an automatic estimate'), 'stateVector.confidence': f('כמה ההערכה בטוחה, מ-0 עד 1', 'How sure the estimate is, 0 to 1'), 'stateVector.computedAt': d('ההערכה חושבה', 'The estimate was made'),
    'stateVector.stateId': f('סוג המצב, הערכה אוטומטית', 'Kind of state, an automatic estimate'), 'stateVector.stateConfidence': f('כמה סוג המצב בטוח, מ-0 עד 1', 'How sure the kind of state is, 0 to 1'),
    sampleCount: f('מספר הקריאות בסיכום', 'How many readings the summary comes from'), lastAnalyzed: d('חושב לאחרונה', 'Last worked out'), createdAt: d('נוצר', 'Created'), updatedAt: d('עודכן', 'Updated'),
  },
};
const MORNINGS: Collection = {
  name: 'morningstates', title: ['הרגיל שלך ושינויים לעומתו, לפי יום', 'Your usual and changes from it, by day'], source: 'body',
  fields: {
    date: d('היום', 'The day'), readiness: f('מוכנות, מ-0 עד 1', 'Readiness, 0 to 1'), readinessConfidence: f('כמה המוכנות בטוחה, מ-0 עד 1', 'How sure the readiness is, 0 to 1'),
    'sleepDebt.debt': f('חוסר שינה (דקות)', 'Sleep owed (minutes)'), 'sleepDebt.ratio': f('חוסר השינה ביחס לצורך', 'Sleep owed compared with the need'), 'sleepDebt.need': f('צורך בשינה (דקות)', 'Sleep needed (minutes)'),
    'sleepDebt.ceiling': f('הגבול העליון של חוסר השינה (דקות)', 'Upper limit of the sleep owed (minutes)'), 'sleepDebt.nights': f('מספר הלילות בחישוב', 'How many nights it comes from'), 'sleepDebt.confidence': f('כמה חישוב השינה בטוח, מ-0 עד 1', 'How sure the sleep figure is, 0 to 1'),
    'night.deep': f('שינה עמוקה באותו לילה (דקות)', 'Deep sleep that night (minutes)'), 'night.light': f('שינה קלה באותו לילה (דקות)', 'Light sleep that night (minutes)'), 'night.rem': f('שנת REM באותו לילה (דקות)', 'REM sleep that night (minutes)'),
    'cosinor.M': f('מהלך הדופק ביממה: הממוצע', 'Heart rate through the day: the average'), 'cosinor.A': f('מהלך הדופק ביממה: כמה הוא עולה ויורד', 'Heart rate through the day: how far it rises and falls'),
    'cosinor.phi': f('מהלך הדופק ביממה: שעת השיא', 'Heart rate through the day: the peak hour'), 'cosinor.confidence': f('מהלך הדופק ביממה: כמה זה בטוח, מ-0 עד 1', 'Heart rate through the day: how sure it is, 0 to 1'), 'cosinor.source': f('מהלך הדופק ביממה: ממה חושב', 'Heart rate through the day: what it was worked out from'),
    ...CUSUM('rhr', 'דופק במנוחה', 'Resting heart rate'), ...CUSUM('hrv', 'HRV', 'HRV'),
  },
};
const DEVICES: Collection = {
  name: 'devices', title: ['הטלפונים של החשבון', 'The account\'s phones'], source: 'phone',
  fields: {
    model: f('דגם', 'Model'), installationId: f('מספר ההתקנה', 'Number of the installation'), publicKey: f('המפתח הציבורי של ההתקנה, לאימות הטלפון', 'The installation\'s public key, to check the phone'),
    firstSeenAt: d('כניסה ראשונה', 'First sign-in', { s: 'kokonada' }), activeSince: d('הטלפון הפעיל מאז', 'The active phone since', { s: 'kokonada' }), knownAt: d('נחשב מוכר מאז', 'Counts as known since', { s: 'kokonada' }), revokedAt: d('יצא מהחשבון', 'Signed out', { s: 'kokonada' }),
    revokedWhy: f('למה יצא', 'Why it was signed out', { s: 'kokonada', v: { signed_out: ['הייתה יציאה ממנו', 'It was signed out'], replaced: ['הייתה כניסה מטלפון אחר', 'Another phone signed in'] } }), signedOutAt: d('יציאה מהחשבון בטלפון הזה', 'Signed out on this phone', { s: 'kokonada' }), purgeAt: d('הרשומה תימחק בתאריך', 'The record is deleted on', { s: 'kokonada' }),
  },
};
const TOKENS: Collection = {
  name: 'refreshtokens', title: ['כניסות פתוחות וקודמות', 'Open and earlier sign-ins'], source: 'kokonada',
  fields: {
    familyId: f('מספר הכניסה', 'Number of the sign-in'), status: f('מצב', 'State', { v: { active: ['פתוחה', 'Open'], rotated: ['הוחלפה בחדשה', 'Replaced by a newer one'], revoked: ['נסגרה', 'Closed'] } }), expiresAt: d('בתוקף עד', 'Valid until'),
    rotatedAt: d('הוחלפה בתאריך', 'Replaced on'), deviceId: f('מספר ההתקנה בטלפון', 'Number of the installation on the phone', { s: 'phone' }), ep: f('כמה פעמים הייתה עד אז יציאה מכל הטלפונים', 'How many times all phones had been signed out by then'),
    revokedReason: f('למה נסגרה', 'Why it was closed', { v: { epoch: ['הייתה יציאה מכל הטלפונים', 'All phones were signed out'] } }), createdAt: d('נוצרה', 'Created'), updatedAt: d('עודכנה', 'Updated'),
  },
};
const CODES: Collection = {
  name: 'authcodes', title: ['קודים חד-פעמיים שנשלחו במייל, בלי הקוד עצמו', 'One-time codes sent by email, without the code itself'], source: 'kokonada',
  fields: {
    emailHash: f('טביעה של כתובת המייל, במקום הכתובת', 'A fingerprint of the email address, in place of it'), purpose: f('למה נשלח', 'What it was for', { v: { signup: ['הרשמה', 'Sign-up'], reset: ['איפוס סיסמה', 'Password reset'], email_change: ['שינוי מייל', 'Email change'], step_up: ['אישור פעולה', 'Confirming an action'] } }),
    action: f('הפעולה שאושרה', 'The action confirmed', { v: { export: ['ייצוא', 'Export'], delete: ['מחיקה', 'Deletion'], password: ['שינוי סיסמה', 'Password change'], email: ['שינוי מייל', 'Email change'], google_link: ['חיבור Google', 'Connecting Google'], google_unlink: ['ניתוק Google', 'Disconnecting Google'] } }),
    attempts: f('כמה ניסיונות', 'How many tries'), createdAt: d('נשלח', 'Sent'), expiresAt: d('היה בתוקף עד', 'Valid until'), consumedAt: d('שימש', 'Used'), cancelledAt: d('בוטל', 'Cancelled'), gen: f('הקוד החדש ביותר נספר במספר הזה', 'Number that tells the newest code'),
  },
};

/** The parts of the page, in the order the export sheet lists them (exp.i.*). */
export const EXPORT_SECTIONS: readonly Section[] = [
  { title: 'exp.i.account', sub: 'exp.i.account.sub', collections: [USER, IDENTITIES, EMAIL_CHANGES] },
  { title: 'exp.i.consents', sub: 'exp.i.consents.sub', collections: [CONSENTS] },
  { title: 'exp.i.moments', sub: 'exp.i.moments.sub', collections: [MOMENTS] },
  { title: 'exp.i.feedback', sub: 'exp.i.feedback.sub', collections: [MOMENT_ROWS, SENTENCE_REPORTS] },
  { title: 'exp.i.learned', sub: 'exp.i.learned.sub', collections: [LEARNING, REWARDS, WEIGHTS] },
  { title: 'exp.i.music', sub: 'exp.i.music.sub', collections: [NEXT_PLAN] },
  { title: 'exp.i.tracks', sub: 'exp.i.tracks.sub', collections: [MOMENT_TRACKS, SESSIONS, SERVES, PROFILE, UNCLASSIFIED] },
  { title: 'exp.i.body', sub: 'exp.i.body.sub', collections: [HEART, SAMPLES, VITALS] },
  { title: 'exp.i.inferred', sub: 'exp.i.inferred.sub', collections: [BODY_PROFILE, MORNINGS] },
  { title: 'exp.i.devices', sub: 'exp.i.devices.sub', collections: [DEVICES, TOKENS, CODES] },
];

const COLLECTIONS: ReadonlyMap<string, Collection> = new Map(EXPORT_SECTIONS.flatMap((s) => s.collections.map((c) => [c.name, c] as const)));
const at = (lang: Lang) => (lang === 'he' ? 0 : 1);
const own = <T>(o: Readonly<Record<string, T>>, k: string): T | undefined => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);

export const fieldOf = (collection: string, path: string): Field | undefined => {
  const c = COLLECTIONS.get(collection);
  return c && own(c.fields, path);
};
/** The field's words, or null for one this version does not know. */
export const exportField = (collection: string, path: string, lang: Lang): string | null => fieldOf(collection, path)?.w[at(lang)] ?? null;

/** A closed value's words; null when the field has no list or the value is not on it. */
export function exportValue(collection: string, path: string, value: unknown, lang: Lang): string | null {
  const v = fieldOf(collection, path)?.v;
  if (!v) return null;
  if (typeof v === 'string') return own(STRINGS as Readonly<Record<string, { he: string; en: string }>>, v + String(value))?.[lang] ?? null;
  return own(v, String(value))?.[at(lang)] ?? null;
}

/** The page's own sentences. */
export const EXPORT_PAGE = {
  title: ['הנתונים שלך ב-Kokonada', 'Your Kokonada data'] as Pair,
  made: ['הוכן', 'Prepared'] as Pair,
  clock: ['השעות לפי השעון של הטלפון', 'Times are by the phone\'s clock'] as Pair,
  about: [
    'זה סיכום קריא של הקובץ Kokonada-export.json, שנשמר לידו. ליד כל נתון כתוב מאיפה הוא. שדה ריק לא מופיע.',
    'This is a readable summary of the file Kokonada-export.json, saved beside it. Each item says where it came from. An empty field is not shown.',
  ] as Pair,
  nothing: ['אין כאן נתונים שמורים.', 'Nothing is kept here.'] as Pair,
  source: ['מקור', 'Source'] as Pair,
  phoneTitle: ['המילים מהיומן בטלפון הזה', 'Journal words on this phone'] as Pair,
  phoneAbout: [
    'המילים שכתבת שמורות רק בטלפון הזה, נוספו לקובץ בטלפון ולא עברו דרכנו. לכל אחת: מתי נכתבה ומספר הרגע שלה. רשימה ריקה אומרת שלא היו מילים שמורות.',
    'The words you wrote are kept on this phone alone, were added to the file on the phone and never passed through us. For each: when it was written and the number of its moment. An empty list means that no words were kept.',
  ] as Pair,
  techTitle: ['שדות שמופיעים רק בקובץ ה-JSON', 'Fields that are in the JSON file alone'] as Pair,
  other: ['נתונים נוספים', 'More data'] as Pair,
  otherAbout: ['הגרסה הזאת של האפליקציה עוד לא מסבירה את הנתונים האלה. הם מופיעים בשמות שלהם בקובץ.', 'This version of the app does not explain these yet. They appear by their names in the file.'] as Pair,
  pleasant: ['נעימות', 'pleasantness'] as Pair,
  energy: ['אנרגיה', 'energy'] as Pair,
};
