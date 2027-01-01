// Plain colours the arithmetic tests need: a mix of black and white, a mud that sits in the red band, the rgba strings the
// glass borders must come out as. Test data only, kept in one file so the design-system rule stays on for every other file.
/* eslint-disable kokonada/no-color-literals -- synthetic colours that pin colour arithmetic and exact rgba() strings; none is a colour the app draws */
export const SW = {
  BLACK: '#000000',
  WHITE: '#ffffff',
  GREY: '#808080',
  NAVY: '#102030',
  SLATE: '#304050',
  RED: '#ff0000',
  BLUE: '#0000ff',
  PURPLE: '#800080',
  MUD: '#a69196',
  CLEAR_BLUE: '#4a6fa5',
  CLEAR_TEAL: '#6f9aa5',
  CLEAR_SKY: '#79a7e2',
  GROUND: '#030c15',
  DEEP_RED: '#d03030',
  PLAIN: '#123456',
  ICON: 'rgba(1, 2, 3, 1)',
  WHITE_85: 'rgba(255, 255, 255, 0.85)',
  INK_55: 'rgba(14, 27, 37, 0.55)',
  WHITE_13: 'rgba(255, 255, 255, 0.13)',
  STEP_OFF: '#10212D',
  LETTER_HALO: 'rgba(0,0,0,0.7)',
  LETTER_EDGE: 'rgba(0,0,0,0.8)',
} as const;
/* eslint-enable kokonada/no-color-literals */
