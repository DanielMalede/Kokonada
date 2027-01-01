/** Runs one call at a time: a caller that arrives while the same `key` is out gets that call's answer, and nothing is sent twice. */
export function createJoined<R>(): (key: string, run: () => Promise<R>) => Promise<R> {
  let out: { key: string; answer: Promise<R> } | null = null;
  return (key, run) => {
    if (out?.key === key) return out.answer;
    const mine = { key, answer: run() };
    out = mine;
    const done = () => { if (out === mine) out = null; };
    mine.answer.then(done, done);
    return mine.answer;
  };
}
