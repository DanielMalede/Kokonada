/** The next call of one of the services waits, before or after the server did its work, until `release`. */
export function hold(owner: object, name: string, when: 'before' | 'after' = 'before') {
  const target = owner as Record<string, (...a: unknown[]) => Promise<unknown>>;
  const real = target[name].bind(owner);
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  let reached = false;
  target[name] = async (...args) => {
    target[name] = real;
    if (when === 'before') { reached = true; await gate; return real(...args); }
    const answer = await real(...args);
    reached = true;
    await gate;
    return answer;
  };
  return { release, reached: () => reached };
}
