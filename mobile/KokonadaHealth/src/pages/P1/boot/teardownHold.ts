// The ending hold (B1 P1 charter §4 TEARDOWN_DONE "or its deadline"; §16 teardown 3000 ms). The shell
// adapter runs the session's teardown when the machine starts an end; whatever the teardown does, the
// machine leaves the ground-only hold at TEARDOWN_DONE, which this sends once, at the teardown's end or
// at the deadline, whichever comes first. A teardown that throws still ends the hold.

export const TEARDOWN_HOLD_MS = 3000;

export function holdTeardown(
  epoch: number,
  teardown: () => Promise<void>,
  done: (event: { readonly type: 'TEARDOWN_DONE'; readonly epoch: number }) => void,
  ms: number = TEARDOWN_HOLD_MS,
): Promise<void> {
  let sent = false;
  const send = () => {
    if (sent) return;
    sent = true;
    done({ type: 'TEARDOWN_DONE', epoch });
  };
  return new Promise<void>((resolve) => {
    const timer = setTimeout(() => { send(); resolve(); }, ms);
    let run: Promise<void>;
    try { run = teardown(); } catch { run = Promise.resolve(); }
    void run.catch(() => undefined).then(() => { clearTimeout(timer); send(); resolve(); });
  });
}
