import { DEAD_LIST } from '../deadList.ts';

// QA-116's dead list holds each uncalled pin once (RA-2, the resilience ceiling check of #332 at b183915): a `file#symbol`
// listed twice would let the ceiling count a pin twice and hide a new uncalled one under the same count. Every key is
// unique, and the detector itself is shown to catch a planted duplicate.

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

  it('flags a planted duplicate, even under another row', () => {
    const first = DEAD_LIST[0];
    expect(duplicates([...DEAD_LIST, { ...first, row: 'UI-000' }])).toEqual([keyOf(first)]);
  });
});
