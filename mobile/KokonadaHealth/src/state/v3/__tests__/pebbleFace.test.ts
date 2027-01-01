import { pebbleFace, moodAnchorOf, sectorOf, aiNoticeKeys, MOOD_ANCHORS } from '../pebbleFace';

describe('pebble face (DEC-207, A-04, T-21)', () => {
  it('no tap and no body state: an empty pebble, no word', () => {
    expect(pebbleFace({ taps: [], bodyState: null, afterMode: false })).toEqual({ kind: 'empty' });
  });

  it('no tap, body state live: only the body word, labelled as an estimate — never a mood word', () => {
    const f = pebbleFace({ taps: [], bodyState: 'quiet', afterMode: false });
    expect(f).toEqual({ kind: 'body', bodyState: 'quiet', estimate: true });
    expect(f).not.toHaveProperty('anchor');
  });

  it('after the user taps, the mood word comes from the taps, and the body word is gone', () => {
    const f = pebbleFace({ taps: [{ x: 0.75, y: 0.25 }], bodyState: 'active', afterMode: false });
    expect(f).toEqual({ kind: 'mood', anchor: 'joy', count: 1 });
  });

  it('"ואיך עכשיו?" ignores the body: it marks only how it feels', () => {
    expect(pebbleFace({ taps: [], bodyState: 'quiet', afterMode: true })).toEqual({ kind: 'empty' });
  });

  it('the mood anchor is the nearest of the 17 to the mean of the taps (prototype palAt)', () => {
    expect(MOOD_ANCHORS).toHaveLength(17);
    expect(moodAnchorOf([{ x: 0, y: 0 }])).toBe('balance');
    expect(moodAnchorOf([{ x: -0.8, y: 0.8 }])).toBe('stress');
    expect(moodAnchorOf([{ x: 0.75, y: -0.75 }, { x: 0.25, y: -0.75 }])).toMatch(/calm|serenity/);
    expect(moodAnchorOf([{ x: 0.3, y: -0.8 }, { x: 0.2, y: -0.7 }])).toBe('calm');
  });

  it('the sentence sector of a tap (prototype sentence(), SECT)', () => {
    expect(sectorOf({ x: 0.05, y: 0.05 })).toBe('middle');
    expect(sectorOf({ x: 0.9, y: 0 })).toBe(0);
    expect(sectorOf({ x: 0, y: 0.9 })).toBe(2);
    expect(sectorOf({ x: -0.9, y: 0 })).toBe(4);
    expect(sectorOf({ x: 0.5, y: -0.5 })).toBe(7);
  });

  it('A-01: the AI notice; the body sentence only while body_state is non-null', () => {
    expect(aiNoticeKeys(null)).toEqual(['ai.notice']);
    expect(aiNoticeKeys('steady')).toEqual(['ai.notice', 'ai.bodyNotice']);
  });
});
