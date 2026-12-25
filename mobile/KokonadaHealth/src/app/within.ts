// A wait with a limit: a native module or a network that never answers does not hold up what waits for it. After `ms`
// the caller goes on with `late()`; the promise itself is not cancelled, and its later answer is dropped here.
export function within<T, L>(p: Promise<T>, ms: number, late: () => L | Promise<L>): Promise<T | L> {
  return new Promise<T | L>((resolve, reject) => {
    const timer = setTimeout(() => resolve(late()), ms);
    p.then((v) => { clearTimeout(timer); resolve(v); }, (e) => { clearTimeout(timer); reject(e); });
  });
}
