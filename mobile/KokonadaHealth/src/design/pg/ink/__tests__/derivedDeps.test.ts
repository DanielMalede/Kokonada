// UI-741: Reanimated's native build ignores a dependency array given to useDerivedValue and logs a warning for each at mount, so
// no call in the ink passes one (what a worklet reads is captured by the worklet itself).
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

const DIR = join(__dirname, '..');
/** The source of each call's arguments, by matching brackets. */
function calls(source: string): string[] {
  const out: string[] = [];
  for (let from = source.indexOf('useDerivedValue('); from >= 0; from = source.indexOf('useDerivedValue(', from + 1)) {
    let depth = 1;
    let at = from + 'useDerivedValue('.length;
    const start = at;
    for (; depth > 0; at++) { if ('([{'.includes(source[at])) depth += 1; else if (')]}'.includes(source[at])) depth -= 1; }
    out.push(source.slice(start, at - 1));
  }
  return out;
}
const withDeps = (args: string) => /,\s*\[[^[\]]*\]\s*,?\s*$/.test(args);

it('the reader sees a dependency array when there is one', () => {
  expect(calls('useDerivedValue(() => [a.value], [a])').map(withDeps)).toEqual([true]);
  expect(calls('useDerivedValue(() => [a.value, b])').map(withDeps)).toEqual([false]);
});

// Reanimated wakes a derived value for every shared value its worklet captured, and a worklet that says `live.place` captures the whole
// `live`: its clock, its blooms and all. The stand-in the other tests run on watches what is read, so only the source can show this.
it('no useDerivedValue of the ink reaches into `live`: it would wake for every value of the scene (UI-1067)', () => {
  const all = readdirSync(DIR).filter((f) => /\.tsx?$/.test(f)).flatMap((f) => calls(readFileSync(join(DIR, f), 'utf8')).map((args) => ({ f, args })));
  expect(all.filter(({ args }) => /\blive\b/.test(args)).map(({ f }) => f)).toEqual([]);
});

it('no useDerivedValue of the ink passes one', () => {
  const files = readdirSync(DIR).filter((f) => /\.tsx?$/.test(f));
  const all = files.flatMap((f) => calls(readFileSync(join(DIR, f), 'utf8')).map((args) => ({ f, args })));
  expect(all.length).toBeGreaterThan(10);
  expect(all.filter(({ args }) => withDeps(args)).map(({ f }) => f)).toEqual([]);
});
