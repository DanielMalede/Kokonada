import { DEAD_LIST } from '../deadList.ts';

// QA-116's dead list holds each uncalled pin once (RA-2, the resilience ceiling check of #332 at b183915). pinFailures
// already rejects an exact duplicate (src/testing/guards/pinnedCallers.ts:326-327, "listed twice"), so this is a fast
// duplicate of that check, kept beside the list (#342's audit, RA-5). It also holds each key to one spelling: a path with
// a backslash, a leading ./ or stray spaces is not a second key it could hide behind.

type Entry = (typeof DEAD_LIST)[number];
const keyOf = (e: Entry) => `${e.file}#${e.name}`;
const duplicates = (list: readonly Entry[]) => {
  const keys = list.map(keyOf);
  return keys.filter((k, i) => keys.indexOf(k) !== i);
};

describe('the dead list holds each pin once (RA-2)', () => {
  it('no file#symbol key appears twice', () => {
    expect(duplicates(DEAD_LIST)).toEqual([]);
  });

  it('every file is written one way: forward slashes, no leading ./, no surrounding spaces, and the name is bare', () => {
    const off = DEAD_LIST.filter((e) => e.file !== e.file.trim() || e.file.includes(String.fromCharCode(92)) || e.file.startsWith('./') || e.name !== e.name.trim());
    expect(off.map(keyOf)).toEqual([]);
  });

  it('flags a planted duplicate, even under another row', () => {
    const first = DEAD_LIST[0];
    expect(duplicates([...DEAD_LIST, { ...first, row: 'UI-000' }])).toEqual([keyOf(first)]);
  });
});
