import { upNextModel } from '../model/upNextModel';

// P3 spec §3 Up Next: the now-playing row pinned, then the rows after it; rows inert while disconnected.

const entries = [
  { id: 'a', title: 'A', artist: 'x', current: false },
  { id: 'b', title: 'B', artist: 'y', current: true },
  { id: 'c', title: 'C', artist: 'z', current: false },
];

describe('upNextModel', () => {
  it('pins the current item and lists what comes after it', () => {
    expect(upNextModel(entries, 'ready')).toEqual({ current: entries[1], rows: [entries[2]], inert: false, disconnected: false });
  });

  it('is empty after the last item', () => {
    expect(upNextModel([entries[1]], 'ready').rows).toEqual([]);
  });

  it('rows are inert and the notice shows while disconnected', () => {
    expect(upNextModel(entries, 'disconnected')).toMatchObject({ inert: true, disconnected: true });
    expect(upNextModel(entries, 'connecting')).toMatchObject({ inert: true, disconnected: false });
  });

  it('with no current item, every row is listed', () => {
    expect(upNextModel(entries.map((e) => ({ ...e, current: false })), 'ready').rows.length).toBe(3);
  });
});
