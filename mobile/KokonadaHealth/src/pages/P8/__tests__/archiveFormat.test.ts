process.env.TZ = 'Asia/Jerusalem';

import { clockText, dayKey, dayLabel, listItems, rowLabel, LRI, PDI, type DayText } from '../archiveFormat.ts';
import type { ArchiveRowView } from '../archiveParse.ts';

// P8's formatting (spec §2 "Day labels", §5; charter §3 "Time", §8 "day labels with the clock moved ±1 day and across
// DST"): Today, Yesterday, the weekday within 7 days, then the date, with the year when it is not this year; the time
// H:mm, LTR-isolated. Days are the device's local calendar days, so a 23 h or 25 h DST day never shifts a label.

const local = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const text: DayText = key => ({ 'time.today': 'Today', 'time.yesterday': 'Yesterday' })[key];
const row = (id: string, at: number | null, over: Partial<ArchiveRowView> = {}): ArchiveRowView => ({ id, at, source: 'points', taps: [{ x: 0, y: 0.5 }], ...over });

describe('dayLabel', () => {
  const now = local(2026, 12, 8, 9);
  it('today, yesterday, a weekday inside 7 days, then the date; the year only when not this year', () => {
    expect(dayLabel(local(2026, 12, 8, 0, 1), now, 'en', text)).toBe('Today');
    expect(dayLabel(local(2026, 12, 7, 23, 59), now, 'en', text)).toBe('Yesterday');
    expect(dayLabel(local(2026, 12, 3), now, 'en', text)).toBe('Thursday');
    expect(dayLabel(local(2026, 12, 2), now, 'en', text)).toBe('Wednesday');
    expect(dayLabel(local(2026, 12, 1), now, 'en', text)).toBe('1 December');
    expect(dayLabel(local(2025, 12, 31), now, 'en', text)).toBe('31 December 2025');
  });

  it('the clock moved ±1 day moves the labels with it', () => {
    const at = local(2026, 12, 8, 8);
    expect(dayLabel(at, now, 'en', text)).toBe('Today');
    expect(dayLabel(at, now + 86_400_000, 'en', text)).toBe('Yesterday');
    expect(dayLabel(at, now - 86_400_000, 'en', text)).toBe('Today'); // a future time is clamped to now by the parse
  });

  it('across the autumn DST change (a 25 h day) and the spring one (a 23 h day)', () => {
    expect(dayLabel(local(2026, 10, 25, 0, 30), local(2026, 10, 26, 0, 10), 'en', text)).toBe('Yesterday');
    expect(dayLabel(local(2026, 10, 24, 23, 50), local(2026, 10, 26, 0, 10), 'en', text)).toBe('Saturday');
    expect(dayLabel(local(2026, 3, 27, 1, 0), local(2026, 3, 28, 0, 10), 'en', text)).toBe('Yesterday');
    expect(dayLabel(local(2026, 3, 27, 23, 59), local(2026, 3, 28, 0, 0), 'en', text)).toBe('Yesterday');
  });

  it('dayKey is the local calendar day', () => {
    expect(dayKey(local(2026, 10, 25, 0, 30))).toBe(dayKey(local(2026, 10, 25, 23, 30)));
    expect(dayKey(local(2026, 10, 25, 23, 59))).not.toBe(dayKey(local(2026, 10, 26, 0, 0)));
  });
});

describe('clockText', () => {
  it('H:mm, isolated left to right', () => {
    expect(clockText(local(2026, 12, 8, 9, 5))).toBe(`${LRI}9:05${PDI}`);
    expect(clockText(local(2026, 12, 8, 14, 32))).toBe(`${LRI}14:32${PDI}`);
  });
});

describe('listItems', () => {
  it('one day header per local day, rows under it; a row with no time stays in the day above it', () => {
    const now = local(2026, 12, 8, 20);
    const items = listItems([row('a', local(2026, 12, 8, 10)), row('b', null), row('c', local(2026, 12, 7, 9)), row('d', local(2026, 12, 7, 8))], now);
    expect(items.map(i => (i.kind === 'day' ? `day:${i.at}` : i.row.id))).toEqual([`day:${local(2026, 12, 8, 10)}`, 'a', 'b', `day:${local(2026, 12, 7, 9)}`, 'c', 'd']);
  });

  it('a first row with no time has no header above it', () => {
    const items = listItems([row('x', null), row('a', local(2026, 12, 8, 10))], local(2026, 12, 8, 20));
    expect(items.map(i => i.kind)).toEqual(['row', 'day', 'row']);
  });

  it('keeps each row object, so an unchanged row re-renders nothing', () => {
    const rows = [row('a', local(2026, 12, 8, 10))];
    const item = listItems(rows, local(2026, 12, 8, 20)).find(i => i.kind === 'row');
    expect(item?.kind === 'row' && item.row).toBe(rows[0]);
  });
});

describe('rowLabel', () => {
  const t = (key: string, args?: Record<string, string | number>) => {
    const table: Record<string, string> = {
      'archive.source.points': 'From your points',
      'archive.source.heartRate': 'From heart rate',
      'archive.row.noStart': 'No points to begin from.',
    };
    if (key === 'archive.row.points.a11y') return args?.n === 1 ? 'One point' : `${args?.n} points`;
    if (key === 'archive.row.a11y') return `${args?.time}, ${args?.source}. ${args?.points}`;
    return table[key];
  };
  it('a row with points: time, source, the count', () => {
    expect(rowLabel(row('a', local(2026, 12, 8, 14, 32), { taps: [{ x: 0, y: 0 }, { x: 0.1, y: 0 }] }), t)).toBe(`${LRI}14:32${PDI}, From your points. 2 points`);
  });
  it('a heart row: time, source, nothing to begin from', () => {
    expect(rowLabel(row('a', local(2026, 12, 8, 14, 32), { source: 'heartRate', taps: [] }), t)).toBe(`${LRI}14:32${PDI}, From heart rate. No points to begin from.`);
  });
  it('a row with no time and no source still speaks', () => {
    expect(rowLabel(row('a', null, { source: 'none', taps: [] }), t)).toBe('No points to begin from.');
  });
});
