// Playing as one view (prototype L535-L541, :192, :1427-:1433): the steering, the "why" row and "up next" are pinned at 192, 142 and 90 above the
// bottom (plus the three-button lift), outside the list; the list above them holds the rest, and the cover is as big as the room that is left, never
// bigger than its own size, hidden under .3 of it. Pure, so every phone and text size is tested without a device: no scroll at normal text on a
// phone the prototype's size, the transport reachable at large text, no target under 48, the cover under the Spotify mark, the notice and the
// progress line counted.
import { playingLayout, coverNatural, linesOf, titleLinesOf, PLAYING_TARGETS, COVER_MIN, LOGO_ROOM, STACK_BOTTOM, UNDER_BANNER, bannerExtraOf, bannerExtraFrom, type PlayingIn } from '../playingLayout';
import { navLift } from '../../../../design/pg/components/metrics';

const PHONES = [
  ['384x832', 384, 832],
  ['360x640', 360, 640],
  ['390x844', 390, 844],
  ['412x915', 412, 915],
  ['411x891', 411, 891],
] as const;
const NAVS = [['gesture bar', 24], ['three buttons', 48]] as const;
const TEXTS = [1, 1.3, 2] as const;
/** The words of the AI notice (DEC-216) with and without the body sentence: 56 and about 120 letters. */
const NOTICE = 56;
const NOTICE_BODY = 120;
/** The tab bar's top over the frame's bottom (bottom 20, height 62). */
const TAB_TOP = 82;
const TRANSPORT = 72;

const base = (over: Partial<PlayingIn>): PlayingIn => ({
  width: 384, height: 832, navBottom: 24, fontScale: 1, ended: false, offer: false, note: false, noticeChars: NOTICE, bannerUp: false, asking: false, endSet: true, titleLines: 2, ...over,
});

describe('the cover card at its natural size', () => {
  it('is the prototype\'s 310 x 290 on a 390 wide phone (inset 40 each side, 40 over, 20 under)', () => {
    const n = coverNatural(390, false);
    expect(n.cardWidth).toBe(310);
    expect(n.height).toBe(290);
  });
  it('the ended card is smaller: 44 over, 26 under, 95 in on each side', () => {
    const n = coverNatural(390, true);
    expect(n.padTop).toBe(44);
    expect(n.padH).toBe(95);
    expect(n.padBottom).toBe(26);
  });
});

describe('the pinned stack (L537-L540)', () => {
  it('90 over the bottom is the tab bar\'s top and 8', () => {
    expect(STACK_BOTTOM).toBe(TAB_TOP + 8);
  });
  describe.each(PHONES)('on %s', (_n, width, height) => {
    describe.each(NAVS)('with a %s', (_m, navBottom) => {
      const lift = navLift(navBottom);
      it('at normal text: up next 90, why 142 and steer 192 over the bottom (the lift added), whatever the phone', () => {
        const l = playingLayout(base({ width, height, navBottom }));
        expect(l.bottoms.upNext).toBe(90 + lift);
        expect(l.bottoms.why).toBe(142 + lift);
        expect(l.bottoms.steer).toBe(192 + lift);
      });
      it('"end set" is on the up-next line at normal text and under the transport at large text', () => {
        expect(playingLayout(base({ width, height, navBottom })).endSetInline).toBe(true);
        expect(playingLayout(base({ width, height, navBottom, fontScale: 1.3 })).endSetInline).toBe(false);
        expect(playingLayout(base({ width, height, navBottom, endSet: false })).endSetInline).toBe(false);
      });
      it('nothing of the stack is under the tab bar: its lowest bottom is over the bar\'s top', () => {
        for (const fontScale of TEXTS) {
          const l = playingLayout(base({ width, height, navBottom, fontScale }));
          expect(Math.min(l.bottoms.upNext, l.bottoms.why, l.bottoms.offer)).toBeGreaterThanOrEqual(TAB_TOP + lift);
        }
      });
      it('ended: the why row alone, at 90; an offer: its card alone, at 90 (+ the end-set line at normal text)', () => {
        expect(playingLayout(base({ width, height, navBottom, ended: true, endSet: false })).bottoms.why).toBe(90 + lift);
        expect(playingLayout(base({ width, height, navBottom, offer: true })).bottoms.offer).toBe(90 + lift + 48);
        expect(playingLayout(base({ width, height, navBottom, offer: true, fontScale: 2 })).bottoms.offer).toBe(90 + lift);
      });
    });
  });
});

describe('384x832 and 390x844 at normal text: one view, nothing scrolls, nothing under the bar', () => {
  describe.each([['384x832', 384, 832], ['390x844', 390, 844], ['412x915', 412, 915], ['411x891', 411, 891]] as const)('%s', (_n, width, height) => {
    it.each(NAVS)('with a %s (the AI notice of two lines, the progress line, the transport, the stack)', (_m, navBottom) => {
      const l = playingLayout(base({ width, height, navBottom }));
      expect(l.scrolls).toBe(false);
      expect(l.content).toBeLessThanOrEqual(l.viewport + 0.5);
      expect(l.cover.hidden).toBe(false);
    });
    it('with the body sentence in the notice too', () => {
      expect(playingLayout(base({ width, height, noticeChars: NOTICE + NOTICE_BODY })).scrolls).toBe(false);
    });
  });
});

describe.each(PHONES)('playing on %s', (_n, width, height) => {
  describe.each(NAVS)('with a %s', (_m, navBottom) => {
    describe.each(TEXTS)('at %s text', (fontScale) => {
      const run = (over: Partial<PlayingIn> = {}) => playingLayout(base({ width, height, navBottom, fontScale, ...over }));

      it('the cover is whole, scaled or hidden, never between .3 and nothing', () => {
        const l = run();
        expect(l.cover.hidden ? l.cover.scale === 0 : l.cover.scale >= COVER_MIN && l.cover.scale <= 1).toBe(true);
      });

      it('the cover is as big as the room allows: its own size, or the list is full to the last dp (or the cover is gone)', () => {
        const l = run();
        if (l.cover.hidden || l.cover.scale === 1) return;
        expect(Math.abs(l.content - l.viewport)).toBeLessThan(0.5);
      });

      it('a bigger room never makes a smaller cover: the longer notice and a note in place of the progress line only shrink it', () => {
        const plain = run().cover.height;
        expect(run({ noticeChars: NOTICE + NOTICE_BODY }).cover.height).toBeLessThanOrEqual(plain + 0.001);
        expect(run({ note: true }).cover.height).toBeLessThanOrEqual(plain + 0.001);
        expect(run({ bannerUp: true }).cover.height).toBeLessThanOrEqual(plain + 0.001);
      });

      it('the transport stays reachable: the list has a viewport at least as high as the transport and what stands over it', () => {
        const l = run();
        expect(l.viewport - l.start).toBeGreaterThanOrEqual(TRANSPORT);
        expect(l.viewport).toBeGreaterThan(0);
      });

      it('a list that scrolls is only a list with the cover gone or at its smallest, or one at large text: at normal text the cover gives way first', () => {
        const l = run();
        if (fontScale < 1.3 && l.scrolls) expect(l.cover.hidden).toBe(true);
      });

      it('no cut text: the rows are as high as their text at this scale, and no target is under 48', () => {
        const l = run({ offer: true });
        for (const t of PLAYING_TARGETS) expect(l.targets[t]).toBeGreaterThanOrEqual(48);
        expect(l.titleHeight).toBeGreaterThan(0);
        expect(l.cover.hidden || l.cover.padTop >= LOGO_ROOM).toBe(true);
      });

      it('the cover keeps clear of Spotify\'s mark: its top is under the logo whatever the scale', () => {
        const l = run({ ended: true, endSet: false });
        if (!l.cover.hidden) expect(l.cover.padTop).toBeGreaterThanOrEqual(LOGO_ROOM);
      });
    });
  });
});

// Spotify's rule: clear space of half the icon's height on every side of the logo. The card draws the logo 24 high, 12 from its top and 22 from its right.
describe('the clear space of Spotify\'s logo on the cover card', () => {
  const LOGO = { top: 12, right: 22, h: 24, w: Math.round(24 * (3432 / 940)), clear: 12 };
  it('the cover starts no higher than the logo\'s bottom and half its height', () => {
    expect(LOGO_ROOM).toBe(LOGO.top + LOGO.h + LOGO.clear);
  });
  it('at every size the card is wide enough for the logo and its clear space on the left, and the cover stays its own square', () => {
    let smallest = 1;
    for (let height = 480; height <= 900; height += 2) {
      for (const [width, fontScale, ended] of [[320, 1, false], [360, 1, false], [384, 1.3, false], [411, 0.8, false], [360, 1, true]] as const) {
        const c = playingLayout(base({ width, height, fontScale, ended })).cover;
        if (c.hidden) continue;
        smallest = Math.min(smallest, c.scale);
        expect(c.cardWidth).toBeGreaterThanOrEqual(LOGO.w + LOGO.right + LOGO.clear);
        expect(c.cardWidth - 2 * c.padH).toBeCloseTo(c.side, 5);
      }
    }
    expect(smallest).toBeLessThan(0.36); // the sweep does reach the small cards
  });
  it('the owner\'s phone (411 wide, text 0.8): nothing scrolls with either bar', () => {
    for (const navBottom of [24, 48]) expect(playingLayout(base({ width: 411, height: 891, navBottom, fontScale: 0.8 })).scrolls).toBe(false);
  });
});

describe('the cover hidden: the logo stands over OPEN SPOTIFY in the title row, and that row is counted', () => {
  const MARK_COLUMN = 20 + 10 + 48; // the logo at 20, half of it clear, the pill
  const small = (over: Partial<PlayingIn> = {}) => playingLayout(base({ width: 360, height: 640, ...over }));
  const shown = (over: Partial<PlayingIn> = {}) => playingLayout(base({ width: 411, height: 1000, ...over }));
  it('the title row is as high as the logo and the pill', () => {
    for (const titleLines of [1, 2] as const) {
      expect(small({ titleLines }).cover.hidden).toBe(true);
      expect(small({ titleLines }).titleHeight).toBeGreaterThanOrEqual(MARK_COLUMN);
      expect(shown({ titleLines }).cover.hidden).toBe(false);
    }
  });
  it('it costs nothing with a two-line title or large text, and at most 8 with one line', () => {
    expect(small({ titleLines: 2 }).titleHeight).toBe(shown({ titleLines: 2 }).titleHeight);
    expect(small({ fontScale: 2 }).titleHeight).toBe(shown({ fontScale: 2 }).titleHeight);
    expect(small({ titleLines: 1 }).titleHeight - shown({ titleLines: 1 }).titleHeight).toBeGreaterThan(0);
    expect(small({ titleLines: 1 }).titleHeight - shown({ titleLines: 1 }).titleHeight).toBeLessThanOrEqual(8);
  });
  it('what the list holds grows by the same', () => {
    const l = small({ titleLines: 1 });
    const s = shown({ titleLines: 1 });
    expect(l.below - s.below).toBeCloseTo(l.titleHeight - s.titleHeight, 5);
    expect(l.content - small({ titleLines: 2 }).content).toBeCloseTo(l.titleHeight - small({ titleLines: 2 }).titleHeight, 5);
  });
});

describe('the rest of the arithmetic', () => {
  it('a bar of the connection or the server moves the start to 112', () => {
    expect(playingLayout(base({ bannerUp: true })).start).toBe(UNDER_BANNER);
    expect(playingLayout(base({})).start).toBe(58);
  });
  it('the title takes one line or two beside OPEN SPOTIFY, by the longest of the queue; a bigger text or a narrower phone only adds lines', () => {
    expect(titleLinesOf([10, 8], 390, 1)).toBe(1);
    expect(titleLinesOf([10, 30], 390, 1)).toBe(2);
    expect(titleLinesOf([], 390, 1)).toBe(1);
    expect(titleLinesOf([10], 390, 2)).toBe(2);
    expect(titleLinesOf([11], 360, 1)).toBe(2);
  });
  it('a one-line title leaves the cover the line: it is bigger than with two', () => {
    const one = playingLayout(base({ titleLines: 1 })).cover.height;
    const two = playingLayout(base({ titleLines: 2 })).cover.height;
    expect(one).toBeGreaterThan(two);
  });
  it('a longer notice has more lines', () => {
    expect(linesOf(0, 300, 13)).toBe(0);
    expect(linesOf(NOTICE, 286, 13)).toBe(2);
    expect(linesOf(NOTICE + NOTICE_BODY, 286, 13)).toBeGreaterThan(linesOf(NOTICE, 286, 13));
    expect(linesOf(NOTICE, 286, 26)).toBeGreaterThan(linesOf(NOTICE, 286, 13));
  });
  it('at 200% on a small phone the stack gives "up next" to the list so the transport has room, and the steering stays pinned', () => {
    const l = playingLayout(base({ width: 360, height: 640, fontScale: 2 }));
    expect(l.heights.steer).toBeGreaterThanOrEqual(56);
    expect(l.viewport - l.start).toBeGreaterThanOrEqual(TRANSPORT);
    if (l.compact) expect(l.bottoms.why).toBe(STACK_BOTTOM);
  });
});

describe('the killed-in-the-background bar is longer than the server bar: it pushes the list down, never over the steering', () => {
  const SAID = 107;
  it('no words, no extra; a short bar fits the 112; the long one at 200% asks for more room than at normal text', () => {
    expect(bannerExtraOf({ chars: 0, width: 384, fontScale: 1, top: 46 })).toBe(0);
    expect(bannerExtraOf({ chars: 20, width: 384, fontScale: 1, top: 46 })).toBe(0);
    const normal = bannerExtraOf({ chars: SAID, width: 384, fontScale: 1, top: 46 });
    const big = bannerExtraOf({ chars: SAID, width: 384, fontScale: 2, top: 46 });
    expect(normal).toBeGreaterThanOrEqual(0);
    expect(big).toBeGreaterThan(normal);
  });
  it('a taller bar moves the start down by its extra; at 200% "up next" goes to the list, so the transport still fits over the steering', () => {
    const extra = bannerExtraOf({ chars: SAID, width: 384, fontScale: 2, top: 46 });
    const l = playingLayout(base({ bannerUp: true, bannerExtra: extra, fontScale: 2 }));
    expect(l.start).toBe(UNDER_BANNER + extra);
    const short = playingLayout(base({ bannerUp: true, fontScale: 2 }));
    expect([short.compact, l.compact]).toEqual([false, true]);
    expect(l.viewport - l.start).toBeGreaterThanOrEqual(TRANSPORT);
    // What leaves the pinned stack is "up next" with its gap (8 at large text), never the steering or the why row.
    expect(short.footer - l.footer).toBeCloseTo(l.heights.upNext + 8, 5);
    expect(l.stack).toBeCloseTo(l.heights.steer + 8 + l.heights.why, 5);
    expect(l.bottoms.why).toBe(STACK_BOTTOM);
    expect(l.bottoms.steer).toBeCloseTo(STACK_BOTTOM + l.heights.why + 8, 5);
  });
});

describe('the bar measured on the screen (UI-1166)', () => {
  it('a bar taller than the 112 allows moves the start by what it measured; one that fits leaves it', () => {
    expect(bannerExtraFrom({ top: 46, height: 48 })).toBe(0);
    expect(bannerExtraFrom({ top: 46, height: 150 })).toBe(Math.ceil(46 + 150 + 8 - UNDER_BANNER));
    expect(bannerExtraFrom({ top: 46, height: 150 })).toBeGreaterThan(bannerExtraFrom({ top: 46, height: 120 }));
  });
  it('the estimate and the measure agree when the bar is the height the estimate guessed', () => {
    const chars = 107;
    const guess = bannerExtraOf({ chars, width: 384, fontScale: 2, top: 46 });
    expect(bannerExtraFrom({ top: 46, height: 112 - 46 + guess - 8 })).toBe(guess);
  });
});
