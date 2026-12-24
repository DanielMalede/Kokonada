// "מה Kokonada למדה" (V.learned, prototype line 1273): one sentence for every copy key the server can send. The server sends no
// sentence, only `learned.<condition>.<target>.<word>` (backend/app/services/learning/facets.js copyKeyOf): 31 conditions (the tap's
// quadrant, the activity, the time of day, a style, the answer after a set), 5 targets and, per target, 3 words. The sentence is
// "<when>: <what changes>." in the pattern of the prototype's own rows, with the music as the subject and never the person: no heart
// rate, no body word, no state named. All of it is drafted (the prototype has only three example rows) and waits for the owner,
// class (c): design-r3/legal-copy.md lists it. The meaning of livelier / softer for `acoustic` and `start` is the lane's reading of
// the server's sign (positive = more energy) and needs the server owner's check.
import type { Str } from './strings';

type Pair = readonly [he: string, en: string];
const tap = ['pos_low', 'pos_high', 'neg_low', 'neg_high', 'neutral'] as const;
const ctx = ['resting', 'walking', 'running', 'workout', 'commuting'] as const;
const time = ['morning', 'midday', 'evening', 'night'] as const;
const style = ['pop', 'rock', 'indie', 'elec', 'hiphop', 'rnb', 'jazz', 'class', 'amb', 'folk', 'isr', 'mizr', 'latin', 'metal', 'world'] as const;
const after = ['too_soft', 'too_lively'] as const;
type Cond = `tap.${(typeof tap)[number]}` | `ctx.${(typeof ctx)[number]}` | `time.${(typeof time)[number]}` | `style.${(typeof style)[number]}` | `after.${(typeof after)[number]}`;
type Target = 'energy' | 'tempo' | 'acoustic' | 'start' | 'fit';
type Word = 'livelier' | 'softer' | 'steadier' | 'fits' | 'misses' | 'mixed';
export type LearnedKey = `learned.${Cond}.${Exclude<Target, 'fit'>}.${'livelier' | 'softer' | 'steadier'}` | `learned.${Cond}.fit.${'fits' | 'misses' | 'mixed'}`;

const WHEN: Record<Cond, Pair> = {
  'tap.pos_low': ['כשמסמנים "נעים, פחות אנרגיה"', 'When you mark "pleasant, less energy"'],
  'tap.pos_high': ['כשמסמנים "נעים, יותר אנרגיה"', 'When you mark "pleasant, more energy"'],
  'tap.neg_low': ['כשמסמנים "לא נעים, פחות אנרגיה"', 'When you mark "unpleasant, less energy"'],
  'tap.neg_high': ['כשמסמנים "לא נעים, יותר אנרגיה"', 'When you mark "unpleasant, more energy"'],
  'tap.neutral': ['כשמסמנים "באמצע"', 'When you mark "in the middle"'],
  'ctx.resting': ['במנוחה', 'At rest'], 'ctx.walking': ['בהליכה', 'While walking'], 'ctx.running': ['בריצה', 'While running'],
  'ctx.workout': ['באימון', 'During a workout'], 'ctx.commuting': ['בדרך', 'On the way'],
  'time.morning': ['בבוקר', 'In the morning'], 'time.midday': ['בצהריים', 'At midday'], 'time.evening': ['בערב', 'In the evening'], 'time.night': ['בלילה', 'At night'],
  'style.pop': ['בסטים עם פופ', 'In pop sets'], 'style.rock': ['בסטים עם רוק', 'In rock sets'], 'style.indie': ['בסטים עם אינדי', 'In indie sets'],
  'style.elec': ['בסטים עם אלקטרוני', 'In electronic sets'], 'style.hiphop': ['בסטים עם היפ הופ', 'In hip hop sets'], 'style.rnb': ['בסטים עם R&B וסול', 'In R&B and soul sets'],
  'style.jazz': ['בסטים עם ג׳אז', 'In jazz sets'], 'style.class': ['בסטים עם קלאסי', 'In classical sets'], 'style.amb': ['בסטים עם אמביינט', 'In ambient sets'],
  'style.folk': ['בסטים עם פולק ואקוסטי', 'In folk and acoustic sets'], 'style.isr': ['בסטים עם ישראלי', 'In Israeli sets'], 'style.mizr': ['בסטים עם מזרחית', 'In Mizrahit sets'],
  'style.latin': ['בסטים עם לטיני', 'In Latin sets'], 'style.metal': ['בסטים עם מטאל', 'In metal sets'], 'style.world': ['בסטים עם מוזיקת עולם', 'In world music sets'],
  'after.too_soft': ['אחרי "רך מדי"', 'After "too soft"'], 'after.too_lively': ['אחרי "חי מדי"', 'After "too lively"'],
};

const WHAT: Record<Target, Partial<Record<Word, Pair>>> = {
  energy: { livelier: ['סטים חיים יותר', 'livelier sets'], softer: ['סטים רכים יותר', 'softer sets'], steadier: ['אנרגיה יציבה לאורך הסט', 'steady energy through the set'] },
  tempo: { livelier: ['קצב מהיר יותר', 'a faster tempo'], softer: ['קצב איטי יותר', 'a slower tempo'], steadier: ['קצב יציב יותר ופחות קפיצות בין שירים', 'a steadier tempo and fewer jumps between tracks'] },
  acoustic: { livelier: ['פחות כלים אקוסטיים', 'fewer acoustic instruments'], softer: ['יותר כלים אקוסטיים', 'more acoustic instruments'], steadier: ['בלי העדפה בין אקוסטי למוגבר', 'no preference between acoustic and amplified'] },
  start: { livelier: ['תחילת הסט חיה יותר', 'a livelier start to the set'], softer: ['תחילת הסט רכה יותר', 'a softer start to the set'], steadier: ['תחילת הסט נשארת כמו שהיא', 'the start of the set stays as it is'] },
  fit: { fits: ['סטים כאלה קיבלו "כן"', 'sets like this got a "yes"'], misses: ['סטים כאלה קיבלו "לא"', 'sets like this got a "no"'], mixed: ['התשובות על סטים כאלה מעורבות', 'answers to sets like this are mixed'] },
};

function build(): Record<LearnedKey, Str> {
  const out: Record<string, Str> = {};
  for (const [cond, [wh, we]] of Object.entries(WHEN)) {
    for (const [target, words] of Object.entries(WHAT)) {
      for (const [word, [h, e]] of Object.entries(words as Record<string, Pair>)) {
        out[`learned.${cond}.${target}.${word}`] = { he: `${wh}: ${h}.`, en: `${we}: ${e}.`, enStatus: 'drafted' };
      }
    }
  }
  return out as Record<LearnedKey, Str>;
}

/** Every sentence the server's copy keys can name (465), drafted. */
export const LEARNED_STRINGS: Record<LearnedKey, Str> = build();

/** The key the server sent when it is one of ours, else null (the row then reads `learned.row.unknown`). */
export const isLearnedKey = (copyKey: string): copyKey is LearnedKey => Object.prototype.hasOwnProperty.call(LEARNED_STRINGS, copyKey);
