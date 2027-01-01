// MB-1010: when the v3 socket looks for a server that is away (a deploy, a lost network). socket.io itself never gives up (createV3Socket:
// waits of 1 s growing to 30 s, with jitter). Two things it cannot know are here:
// - the app came to the front or the phone's network returned: the wait under way is over, one try goes out now;
// - the app is behind another one with no set: there is nobody to reach the server for, so nothing is tried until it is in front again.
// With a set the search goes on behind another app too, or its events would not reach the server.
// A socket whose token was refused (not `active`) is not touched: its way back is recoverV3Auth's.

export interface KeptSocket {
  on(event: string, cb: (payload?: any) => void): void;
  off(event: string, cb: (payload?: any) => void): void;
  connect(): void;
  disconnect(): void;
  /** socket.io's `active`: it connects again by itself. */
  readonly active?: boolean;
  /** It is between two tries: no connection, and none being opened. */
  readonly waiting?: boolean;
}

export interface LineWorld {
  foreground(cb: (active: boolean) => void): () => void;
  connectivity(cb: (online: boolean) => void): () => void;
  /** A set is being built or played, or its end is still owed. */
  holdsSet(): boolean;
}

export function keepLine(socket: KeptSocket, world: LineWorld): () => void {
  let front = true;
  let up = false;
  let online: boolean | null = null;
  /** The search was stopped here, not by a refusal or a close. */
  let resting = false;
  let stopped = false;
  const rest = () => {
    if (stopped || front || up || resting || !socket.active || world.holdsSet()) return;
    resting = true;
    socket.disconnect();
  };
  const now = () => {
    if (stopped || (!resting && !socket.waiting)) return; // an earlier listener of the same event may have closed the services
    if (!resting) socket.disconnect(); // what waits is let go; what the app sent meanwhile stays in the socket's buffer
    resting = false;
    socket.connect();
  };
  const onUp = () => { up = true; };
  // After every other listener: recoverV3Auth tells a refusal by `active`, which resting would change under it.
  const onDown = () => { up = false; void Promise.resolve().then(rest); };
  socket.on('connect', onUp);
  socket.on('disconnect', onDown);
  socket.on('connect_error', onDown);
  const offFront = world.foreground((active) => { front = active; if (active) now(); else rest(); });
  const offNet = world.connectivity((v) => {
    const back = online === false && v;
    online = v;
    if (back && (front || world.holdsSet())) now();
  });
  return () => {
    stopped = true;
    offFront();
    offNet();
    socket.off('connect', onUp);
    socket.off('disconnect', onDown);
    socket.off('connect_error', onDown);
  };
}
