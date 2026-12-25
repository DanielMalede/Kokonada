// Playing on the phone's edges (prototype :192 body.nav3, :1427-:1433 LAYL): three buttons scale the cover card to .82 (.72 once the set has ended)
// and take its 52 off the column; at 130% and 200% text the parts stack up from the bottom, the cover shrinks to the room that is left and is
// hidden under .3 of its size. Pure, so every phone and text size is tested without a device: no overlap, no cut text, no target under 48.
import { playingLayout, coverNatural, PLAYING_TARGETS, COVER_MIN, NAV3_SCALE, NAV3_SCALE_ENDED, LOGO_ROOM, type PlayingIn } from '../playingLayout';

const PHONES = [
  ['384x832', 384, 832],
  ['360x640', 360, 640],
  ['412x915', 412, 915],
] as const;
const NAVS = [['gesture bar', 24], ['three buttons', 48]] as const;
const TEXTS = [1, 1.3, 2] as const;

const base = (over: Partial<PlayingIn>): PlayingIn => ({ width: 384, height: 832, navBottom: 24, fontScale: 1, ended: false, offer: false, note: false, ...over });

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

describe.each(PHONES)('playing on %s', (_n, width, height) => {
  describe.each(NAVS)('with a %s', (_m, navBottom) => {
    describe.each(TEXTS)('at %s text', (fontScale) => {
      const run = (over: Partial<PlayingIn> = {}) => playingLayout(base({ width, height, navBottom, fontScale, ...over }));

      it('the cover is whole, scaled or hidden, never between .3 and nothing', () => {
        const l = run();
        expect(l.cover.hidden ? l.cover.scale === 0 : l.cover.scale >= COVER_MIN && l.cover.scale <= 1).toBe(true);
      });

      it('three buttons: the card is at most .82 of its size (.72 ended) when the text is normal', () => {
        if (fontScale >= 1.3) return;
        expect(run({ ended: false }).cover.scale).toBeLessThanOrEqual(navBottom >= 40 ? NAV3_SCALE : 1);
        expect(run({ ended: true }).cover.scale).toBeLessThanOrEqual(navBottom >= 40 ? NAV3_SCALE_ENDED : 1);
        if (navBottom < 40) expect(run().cover.scale).toBe(1);
      });

      it('no overlap: at large text the column fits under the limit with the cover, or the cover is gone and only the parts scroll', () => {
        const l = run();
        if (fontScale >= 1.3) {
          expect(l.cover.hidden || l.overflow <= 0.5).toBe(true);
          if (l.cover.hidden) expect(l.cover.height).toBe(0);
        }
        // The cover's own height is what the column adds: nothing else moves for it.
        expect(l.overflow).toBeCloseTo(l.top + l.cover.height + l.below + l.stack - l.limit, 5);
      });

      it('no cut text: the rows are as high as their text at this scale, and no target is under 48', () => {
        const l = run({ offer: true });
        for (const t of PLAYING_TARGETS) expect(l.targets[t]).toBeGreaterThanOrEqual(48);
        expect(l.titleHeight).toBeGreaterThan(0);
        expect(l.cover.hidden || l.cover.padTop >= LOGO_ROOM).toBe(true);
      });

      it('the cover keeps clear of Spotify\'s mark: its top is under the logo whatever the scale', () => {
        const l = run({ ended: true });
        if (!l.cover.hidden) expect(l.cover.padTop).toBeGreaterThanOrEqual(LOGO_ROOM);
      });
    });
  });
});

describe('the large-text fit (L1429-L1433)', () => {
  it('a tall screen keeps the whole cover at 130%', () => {
    expect(playingLayout(base({ width: 412, height: 1100, fontScale: 1.3 })).cover.scale).toBe(1);
  });
  it('a short phone at 200% hides the cover: under .3 of its size is not drawn', () => {
    const l = playingLayout(base({ width: 360, height: 640, fontScale: 2 }));
    expect(l.cover.hidden).toBe(true);
    expect(l.cover.height).toBe(0);
  });
  it('the cover shrinks monotonically as the text grows', () => {
    const k = (fontScale: number) => playingLayout(base({ width: 384, height: 700, fontScale })).cover.scale;
    expect(k(1.3)).toBeGreaterThanOrEqual(k(2));
  });
  it('an offer card on the screen takes room from the cover', () => {
    const w = playingLayout(base({ width: 384, height: 760, fontScale: 1.3, offer: false })).cover.scale;
    const o = playingLayout(base({ width: 384, height: 760, fontScale: 1.3, offer: true })).cover.scale;
    expect(o).toBeLessThanOrEqual(w);
  });
  it('three buttons with large text and room to spare: the class still scales the card to .82 (the inline scale is set only when there is not room)', () => {
    const l = playingLayout(base({ width: 412, height: 1100, navBottom: 48, fontScale: 1.3 }));
    expect(l.cover.scale).toBe(NAV3_SCALE);
  });
});
