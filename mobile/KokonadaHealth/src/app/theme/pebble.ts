// Pebble & Glass tokens for the v3 screens: values copied from the token contract
// (docs/contracts/tokens/pebble-glass.tokens.json, 1.0.0-contract). Track 1 generates the real module; until it
// lands, the v3 screens import only from here, so re-pointing this file is the whole switch. Do not hand-edit values:
// regenerate from the contract.
import type { BodyState } from '../../net/wire';
import type { MoodAnchor } from '../../state/v3/pebbleFace';

export type Rgba = string | { hex: string; alpha: number };
export type ThemeName = 'night' | 'day';
export type Tri = { p: string; s: string; a: string };

export const themes = {
  "night": {
    "ground": "#030C15",
    "text1": "#EAF1F3",
    "text2": {
      "hex": "#EAF1F3",
      "alpha": 0.84
    },
    "text3": {
      "hex": "#EAF1F3",
      "alpha": 0.72
    },
    "hairline": {
      "hex": "#FFFFFF",
      "alpha": 0.12
    },
    "scrim": {
      "hex": "#030A12",
      "alpha": 0.55
    },
    "glassBorder": {
      "hex": "#FFFFFF",
      "alpha": 0.13
    },
    "sheetFill": {
      "hex": "#0E1A24",
      "alpha": 0.94
    },
    "controlBorder": {
      "hex": "#FFFFFF",
      "alpha": 0.13
    },
    "focusRing": "#EAF1F3",
    "primaryFill": "#E1EEF2",
    "primaryText": "#0B1620",
    "primaryDisabledBorder": {
      "hex": "#FFFFFF",
      "alpha": 0.18
    },
    "primaryDisabledText": {
      "hex": "#EAF1F3",
      "alpha": 0.72
    },
    "chipFill": {
      "hex": "#EAF1F3",
      "alpha": 0.14
    },
    "selectedRing": "#EAF1F3",
    "noticeFill": {
      "hex": "#030A12",
      "alpha": 0.62
    },
    "noticeText": "#EAF1F3",
    "noticeBorder": {
      "hex": "#FFFFFF",
      "alpha": 0.1
    },
    "coachFill": {
      "hex": "#0A141C",
      "alpha": 0.985
    },
    "neutral": {
      "p": "#7692AC",
      "s": "#566A88",
      "a": "#BCCCDE"
    }
  },
  "day": {
    "ground": "#F3F6FA",
    "text1": "#0E1B25",
    "text2": {
      "hex": "#0E1B25",
      "alpha": 0.78
    },
    "text3": {
      "hex": "#0E1B25",
      "alpha": 0.64
    },
    "hairline": {
      "hex": "#0E1B25",
      "alpha": 0.17
    },
    "scrim": {
      "hex": "#EBF0F5",
      "alpha": 0.55
    },
    "glassBorder": {
      "hex": "#FFFFFF",
      "alpha": 0.85
    },
    "sheetFill": {
      "hex": "#FAFCFD",
      "alpha": 0.97
    },
    "controlBorder": {
      "hex": "#0E1B25",
      "alpha": 0.55
    },
    "focusRing": "#0E1B25",
    "primaryFill": "#0E1B25",
    "primaryText": "#FFFFFF",
    "primaryDisabledBorder": {
      "hex": "#0E1B25",
      "alpha": 0.3
    },
    "primaryDisabledText": {
      "hex": "#0E1B25",
      "alpha": 0.64
    },
    "chipFill": {
      "hex": "#0E1B25",
      "alpha": 0.08
    },
    "selectedRing": "#0E1B25",
    "noticeFill": {
      "hex": "#FFFFFF",
      "alpha": 0.88
    },
    "noticeText": "#0E1B25",
    "noticeBorder": {
      "hex": "#FFFFFF",
      "alpha": 0.1
    },
    "coachFill": {
      "hex": "#FCFDFE",
      "alpha": 0.985
    },
    "neutral": {
      "p": "#A8B8CA",
      "s": "#96A6BC",
      "a": "#CED8E6"
    }
  }
} as const;

export const moodColors: Record<ThemeName, Record<MoodAnchor, Tri>> = {
  "night": {
    "stress": {
      "p": "#D355D8",
      "s": "#8954E5",
      "a": "#F7B1DF"
    },
    "alertness": {
      "p": "#5379FD",
      "s": "#00B3D4",
      "a": "#C6CCFF"
    },
    "energy": {
      "p": "#ABE841",
      "s": "#00D3CB",
      "a": "#B8FBC5"
    },
    "excitement": {
      "p": "#FB6CD8",
      "s": "#CA71F3",
      "a": "#FED5FE"
    },
    "tension": {
      "p": "#AC70E9",
      "s": "#635FC2",
      "a": "#E5C2F6"
    },
    "restlessness": {
      "p": "#58AFE0",
      "s": "#39ABAC",
      "a": "#B8DCFD"
    },
    "focus": {
      "p": "#47CF79",
      "s": "#25B4E2",
      "a": "#A0F2D5"
    },
    "joy": {
      "p": "#FFC06E",
      "s": "#FAA453",
      "a": "#FFEBCA"
    },
    "sadness": {
      "p": "#0072C6",
      "s": "#724EA0",
      "a": "#96BAEB"
    },
    "indifference": {
      "p": "#5D9BBB",
      "s": "#7D7EC1",
      "a": "#A7D3E1"
    },
    "contentment": {
      "p": "#66E6BA",
      "s": "#83C575",
      "a": "#B1F5E6"
    },
    "ease": {
      "p": "#DEA5F0",
      "s": "#A698E4",
      "a": "#F0E0FF"
    },
    "heaviness": {
      "p": "#394EAA",
      "s": "#004985",
      "a": "#9A9FD6"
    },
    "tiredness": {
      "p": "#816EA9",
      "s": "#3D7BA4",
      "a": "#B6B3D6"
    },
    "calm": {
      "p": "#54CEC2",
      "s": "#5FB28B",
      "a": "#B0EBEB"
    },
    "serenity": {
      "p": "#73E2C8",
      "s": "#A39ADF",
      "a": "#C9F1D0"
    },
    "balance": {
      "p": "#8FD7F0",
      "s": "#768EDC",
      "a": "#BBECED"
    }
  },
  "day": {
    "stress": {
      "p": "#C547CB",
      "s": "#8954E5",
      "a": "#BB79A5"
    },
    "alertness": {
      "p": "#5379FD",
      "s": "#008DAD",
      "a": "#888DC3"
    },
    "energy": {
      "p": "#629A00",
      "s": "#00938D",
      "a": "#63A471"
    },
    "excitement": {
      "p": "#D044B1",
      "s": "#A44BCB",
      "a": "#A984A9"
    },
    "tension": {
      "p": "#A064DB",
      "s": "#6E6BCF",
      "a": "#A583B4"
    },
    "restlessness": {
      "p": "#3690BF",
      "s": "#008C8E",
      "a": "#7496B5"
    },
    "focus": {
      "p": "#00A24F",
      "s": "#0088B4",
      "a": "#53A48A"
    },
    "joy": {
      "p": "#B97515",
      "s": "#B36300",
      "a": "#A38F70"
    },
    "sadness": {
      "p": "#168BE1",
      "s": "#8965BA",
      "a": "#7294C3"
    },
    "indifference": {
      "p": "#508FAE",
      "s": "#7172B4",
      "a": "#709AA8"
    },
    "contentment": {
      "p": "#009E77",
      "s": "#4D8C3E",
      "a": "#5FA194"
    },
    "ease": {
      "p": "#A46EB5",
      "s": "#7C6DB6",
      "a": "#9A8BAB"
    },
    "heaviness": {
      "p": "#647EE0",
      "s": "#3C7EBE",
      "a": "#888DC3"
    },
    "tiredness": {
      "p": "#8D7AB6",
      "s": "#4381AA",
      "a": "#918DAF"
    },
    "calm": {
      "p": "#009B90",
      "s": "#388D68",
      "a": "#659E9E"
    },
    "serenity": {
      "p": "#1C9B84",
      "s": "#7A6FB1",
      "a": "#789D7F"
    },
    "balance": {
      "p": "#4991A9",
      "s": "#5F75C1",
      "a": "#6E9C9D"
    }
  }
};

export const bodyColors: Record<ThemeName, Record<BodyState, Tri>> = {
  "night": {
    "quiet": {
      "p": "#79A7E2",
      "s": "#6F83C3",
      "a": "#BFDBF8"
    },
    "active": {
      "p": "#00D4D5",
      "s": "#0FB89A",
      "a": "#ADF3F7"
    },
    "slowed": {
      "p": "#6F7BBC",
      "s": "#5E5A9A",
      "a": "#B7C3E5"
    },
    "brisk": {
      "p": "#40D9C1",
      "s": "#60BA8D",
      "a": "#BBF6ED"
    },
    "steady": {
      "p": "#71C5DF",
      "s": "#5DA1C8",
      "a": "#C0EEFA"
    }
  },
  "day": {
    "quiet": {
      "p": "#5C88C1",
      "s": "#6377B6",
      "a": "#7B95B0"
    },
    "active": {
      "p": "#00A0A2",
      "s": "#009276",
      "a": "#5B9FA3"
    },
    "slowed": {
      "p": "#7581C2",
      "s": "#7471B3",
      "a": "#8691B2"
    },
    "brisk": {
      "p": "#009F89",
      "s": "#308E63",
      "a": "#679F97"
    },
    "steady": {
      "p": "#3C93AC",
      "s": "#3E83A8",
      "a": "#6F9AA5"
    }
  }
};

export const layout = { touchTargetMin: 48, ctaMinHeight: 50, screenTop: 58, screenX: 22, screenXSmall: 18, gap: 12, plateMin: 220, plateMax: 236, dotSize: 8, tabBarBottom: 20, tabBarWidth: 278, tabBarHeight: 62 } as const;
export const spacing = { row: { padX: 17, padY: 12, minHeight: 52, gap: 12 }, sheet: { padTop: 12, padX: 24, padBottom: 30, gap: 12 }, dialog: { pad: 24, marginX: 22, gap: 12 }, chip: { padX: 16, gap: 6 } } as const;
export const radius = { pill: 9999, sheetTop: 30, dialog: 28, group: 21, tile: 20, toast: 20, note: 16, banner: 16, notice: 14, focusRing: 12, checkbox: 7 } as const;
/** spacing.scale [0,2,4,8,12,16,20,24,32,40,48,64,80], by value. */
export const space = { s2: 2, s4: 4, s8: 8, s12: 12, s16: 16, s20: 20, s24: 24, s32: 32, s40: 40, s48: 48, s64: 64, s80: 80 } as const;
/** Line widths: a hairline and a glass edge (1), the selected ring (selected.ringWidth 1.5), the pebble's rim (2). */
export const stroke = { hairline: 1, ring: 1.5, pebble: 2 } as const;
/** The bottom inset a scrolling screen keeps clear of the tab bar (tabBar.bottomDp + heightDp + a gap). */
export const tabBarClearance = 20 + 62 + 38;
export const type = { caption: 12, label: 14, body: 16, title: 20, voiceS: 24, voiceM: 32, voiceL: 40, notice: 13, rowCaption: 13, legalList: 14, families: { ui: 'Heebo', voice: 'Bellefair' } } as const;
export const motion = { toastMinVisibleMs: 4000, reducedScreenCrossfadeMs: 200 } as const;

/** '#RRGGBB' or {hex, alpha} → a colour React Native accepts. */
export function rgba(c: Rgba): string {
  if (typeof c === 'string') return c;
  const n = parseInt(c.hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${c.alpha})`;
}
