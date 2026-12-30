import { avgTap, daysAgo, groupByDay, isFirstWeek, timeOf, weekDays, weekPoints, weekSummary, clockZoneOf, homeCity, subKeyOf } from '../archiveModel';

const NOW = new Date(2026, 11, 23, 14, 20);
const at = (daysBack: number, h: number, m: number) => new Date(2026, 11, 23 - daysBack, h, m).toISOString();

describe('archive model', () => {
  it('a time is HH:MM on the phone clock', () => {
    expect(timeOf(at(0, 9, 5))).toBe('09:05');
    expect(timeOf('nope')).toBe('');
  });
  it('days ago counts calendar days, not 24-hour spans', () => {
    expect(daysAgo(at(0, 0, 1), NOW)).toBe(0);
    expect(daysAgo(at(1, 23, 59), NOW)).toBe(1);
    expect(daysAgo(at(3, 8, 0), NOW)).toBe(3);
  });
  it('groups consecutive moments of one day under one header and keeps the order', () => {
    const items = [{ createdAt: at(0, 12, 40) }, { createdAt: at(0, 9, 12) }, { createdAt: at(1, 18, 5) }, { createdAt: at(3, 23, 10) }];
    const g = groupByDay(items, NOW);
    expect(g.map((x) => [x.ago, x.items.length])).toEqual([[0, 2], [1, 1], [3, 1]]);
  });
  it('the average of the points of a day', () => {
    expect(avgTap([])).toBeNull();
    expect(avgTap([{ x: 0, y: 0 }, { x: 1, y: -0.5 }])).toEqual({ x: 0.5, y: -0.25 });
  });
  it('the week is seven days, oldest first, today last, an empty day has no average', () => {
    const items = [{ createdAt: at(0, 12, 0), taps: [{ x: 0.4, y: 0.4 }] }, { createdAt: at(0, 9, 0), taps: [{ x: 0.2, y: 0 }] }, { createdAt: at(2, 9, 0), taps: [{ x: -1, y: -1 }] }, { createdAt: at(9, 9, 0), taps: [{ x: 1, y: 1 }] }];
    const w = weekDays(items, NOW);
    expect(w).toHaveLength(7);
    expect(w[6].isToday).toBe(true);
    expect(w[6].avg).toEqual({ x: 0.30000000000000004, y: 0.2 });
    expect(w[4].avg).toEqual({ x: -1, y: -1 });
    expect(w[5].avg).toBeNull();
    expect(weekPoints(items, NOW)).toHaveLength(3);
  });
  it('the first week: the oldest moment is under seven days old', () => {
    expect(isFirstWeek([], NOW)).toBe(false);
    expect(isFirstWeek([{ createdAt: at(2, 8, 0) }], NOW)).toBe(true);
    expect(isFirstWeek([{ createdAt: at(8, 8, 0) }, { createdAt: at(0, 8, 0) }], NOW)).toBe(false);
  });
});

describe('week set count', () => {
  it('counts sets of the last seven days only', () => {
    const items = [{ createdAt: at(0, 9, 0), kind: 'set' }, { createdAt: at(2, 9, 0), kind: 'note' }, { createdAt: at(6, 9, 0), kind: 'set' }, { createdAt: at(7, 9, 0), kind: 'set' }];
    expect(require('../archiveModel').weekSetCount(items, NOW)).toBe(2);
  });
});

describe('weekSummary (L573: the sentence beside the map)', () => {
  // The words are a count ('most of your points were pleasant'), so the side is the side of most points, not of their mean.
  it('one far pleasant point does not outweigh two slightly unpleasant ones', () => {
    expect(weekSummary([{ x: 0.9, y: 0.1 }, { x: -0.1, y: 0.1 }, { x: -0.2, y: 0.1 }])).toMatchObject({ pleasant: false });
  });
  it('one far unpleasant point does not outweigh two slightly pleasant ones', () => {
    expect(weekSummary([{ x: -0.9, y: 0.1 }, { x: 0.1, y: 0.1 }, { x: 0.2, y: 0.1 }])).toMatchObject({ pleasant: true });
  });
  it('with no majority on either side none is said, whatever the mean (RA-6)', () => {
    expect(weekSummary([{ x: 0.9, y: 0 }, { x: 0.1, y: 0 }, { x: -0.1, y: 0 }, { x: -0.2, y: 0 }])).toMatchObject({ pleasant: null });
    expect(weekSummary([{ x: -0.9, y: 0 }, { x: 0, y: 0 }, { x: 0.1, y: 0 }])).toMatchObject({ pleasant: null });
  });
  it('under three points: how many there are, and that the picture comes from three', () => {
    expect(weekSummary([])).toEqual({ kind: 'few', n: 0 });
    expect(weekSummary([{ x: 0.3, y: 0.1 }, { x: 0.2, y: 0.1 }])).toEqual({ kind: 'few', n: 2 });
  });
  it('three or more: the side of the mean (pleasant or less pleasant) and the energy of the mean', () => {
    expect(weekSummary([{ x: 0.5, y: 0.4 }, { x: 0.2, y: 0.3 }, { x: -0.1, y: 0.2 }])).toEqual({ kind: 'some', pleasant: true, energetic: true, n: 3 });
    expect(weekSummary([{ x: -0.5, y: -0.4 }, { x: -0.2, y: -0.3 }, { x: 0.1, y: -0.2 }])).toEqual({ kind: 'some', pleasant: false, energetic: false, n: 3 });
  });
});

describe('the clock of a moment (L576, L642: a moment made on another clock than the phone clock)', () => {
  it('a time can be read on another clock', () => {
    const iso = '2026-12-23T12:30:00.000Z';
    expect(timeOf(iso, 'UTC')).toBe('12:30');
    expect(timeOf(iso, 'Asia/Jerusalem')).toBe('14:30');
    expect(timeOf(iso, 'Not/AZone')).toMatch(/^\d\d:\d\d$/);
  });
  it('another clock only when the moment names a zone and it differs from the phone clock; null or none means no note', () => {
    expect(clockZoneOf(null, 'Asia/Jerusalem')).toBeUndefined();
    expect(clockZoneOf(undefined, 'Asia/Jerusalem')).toBeUndefined();
    expect(clockZoneOf('Asia/Jerusalem', 'Asia/Jerusalem')).toBeUndefined();
    expect(clockZoneOf('Asia/Jerusalem', 'America/New_York')).toBe('Asia/Jerusalem');
    expect(clockZoneOf('Asia/Jerusalem', null)).toBeUndefined();
  });
  it('the city is named by the zone: Jerusalem in Hebrew, else the zone own city', () => {
    expect(homeCity('Asia/Jerusalem', 'he')).toBe('ירושלים');
    expect(homeCity('Asia/Jerusalem', 'en')).toBe('Jerusalem');
    expect(homeCity('America/New_York', 'en')).toBe('New York');
  });
});

describe('the sub line (L329: "נגיעות ודופק" only when the heart rate was used)', () => {
  it('heart rate used or not', () => {
    expect(subKeyOf(true)).toBe('archive.sub.tapsHr');
    expect(subKeyOf(false)).toBe('archive.sub.taps');
    expect(subKeyOf(undefined)).toBe('archive.sub.taps');
  });
});
