// The gallery's own words, in Hebrew and English. Synthetic: sample labels for showing a component, never a product line,
// never a legal or health statement (no screen copy is decided here). The one fixed line it cannot choose is the erasure
// dialog's "אי אפשר לשחזר", which the contract sets in Hebrew.
export type Lang = 'he' | 'en';

export type GalleryCopy = {
  title: string;
  buttons: string; primary: string; secondary: string; quiet: string; secondaryOff: string;
  selection: string; chips: readonly [string, string, string]; segments: readonly [string, string, string]; stepBar: string;
  toggle: string; toggleLabel: string; toggleHint: string;
  glass: string; glassBody: string;
  plate: string; plateList: string;
  tabs: string; tabItems: readonly [string, string, string];
  progress: string; progressLabel: string; range: string;
  type: string; steps: Readonly<Record<'caption' | 'label' | 'body' | 'title' | 'voice.s' | 'voice.m' | 'voice.l', string>>;
  sheet: string; openSheet: string; sheetTitle: string; sheetBody: string; sheetAction: string;
  erasure: string; openErasure: string; erasureTitle: string; erasureDeleted: string; erasureStays: string; cancel: string; confirm: string;
};

export const GALLERY_COPY: Readonly<Record<Lang, GalleryCopy>> = {
  he: {
    title: 'גלריית רכיבים',
    buttons: 'כפתורים', primary: 'המשך', secondary: 'לאפשרויות', quiet: 'אולי אחר כך', secondaryOff: 'לא זמין',
    selection: 'בחירה', chips: ['רגוע', 'ממוקד', 'עייף'], segments: ['שבוע', 'חודש', 'הכול'], stepBar: 'עד כמה',
    toggle: 'מתג', toggleLabel: 'תזכורת בערב', toggleHint: 'אפשר לשנות בכל רגע',
    glass: 'זכוכית', glassBody: 'לוח זכוכית על הדיו: טשטוש, ושכבת צבע קלה.',
    plate: 'לוח הרגש', plateList: 'בחירה מרשימה',
    tabs: 'סרגל לשוניות', tabItems: ['בית', 'ארכיון', 'אני'],
    progress: 'התקדמות', progressLabel: '60%', range: '62\u201378',
    type: 'סולם הטקסט',
    steps: { caption: 'כיתוב', label: 'תווית', body: 'טקסט גוף', title: 'כותרת', 'voice.s': 'קול קטן', 'voice.m': 'קול בינוני', 'voice.l': 'קול גדול' },
    sheet: 'גיליון', openSheet: 'פתיחת גיליון', sheetTitle: 'כותרת הגיליון', sheetBody: 'גוף הגיליון, עם פס פעולה דביק למטה.', sheetAction: 'אישור',
    erasure: 'דיאלוג מחיקה', openErasure: 'פתיחת דיאלוג מחיקה', erasureTitle: 'למחוק את ההיסטוריה?', erasureDeleted: 'הסשנים והמדידות נמחקים', erasureStays: 'החשבון נשאר', cancel: 'ביטול', confirm: 'מחיקה',
  },
  en: {
    title: 'Component gallery',
    buttons: 'Buttons', primary: 'Continue', secondary: 'Options', quiet: 'Maybe later', secondaryOff: 'Unavailable',
    selection: 'Selection', chips: ['Calm', 'Focused', 'Tired'], segments: ['Week', 'Month', 'All'], stepBar: 'How much',
    toggle: 'Toggle', toggleLabel: 'Evening reminder', toggleHint: 'You can change this any time',
    glass: 'Glass', glassBody: 'A glass panel on the ink: a blur and a light tint.',
    plate: 'Mood plate', plateList: 'Pick from a list',
    tabs: 'Tab bar', tabItems: ['Home', 'Archive', 'Me'],
    progress: 'Progress', progressLabel: '60%', range: '62\u201378',
    type: 'Type scale',
    steps: { caption: 'Caption', label: 'Label', body: 'Body text', title: 'Title', 'voice.s': 'Voice small', 'voice.m': 'Voice medium', 'voice.l': 'Voice large' },
    sheet: 'Sheet', openSheet: 'Open the sheet', sheetTitle: 'Sheet title', sheetBody: 'The sheet body, with a sticky action bar below.', sheetAction: 'Confirm',
    erasure: 'Erasure dialog', openErasure: 'Open the erasure dialog', erasureTitle: 'Delete the history?', erasureDeleted: 'Sessions and readings are deleted', erasureStays: 'The account stays', cancel: 'Cancel', confirm: 'Delete',
  },
};
