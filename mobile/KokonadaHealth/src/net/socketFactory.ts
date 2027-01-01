import { io } from 'socket.io-client';
import { BACKEND_URL } from '../health/config';
import type { SocketLike } from './socketClient';

// On-device adapter: builds a real Socket.IO connection behind the SocketLike port
// KokonadaSocket depends on. Transient reconnection (backoff, attempt cap) is the
// library's job — KokonadaSocket only takes over on auth_expired, where the dead
// token must not be reused. `autoConnect: false` so KokonadaSocket owns the open.
// Pinned over the real socket.io-client in __tests__/socketFactory.test.ts; KokonadaSocket is tested
// against a fake socket.
//
// RA-6: once the Manager has spent `reconnectionAttempts` it gives up and emits 'reconnect_failed' on
// ITSELF, never on the socket (socket.io-client manager.js:365-369). The port carries it under the same
// name, so KokonadaSocket can drop a socket that will never come back.
const MANAGER_EVENT = 'reconnect_failed';

export function createBackendSocket(token: string): SocketLike {
  const socket = io(BACKEND_URL, {
    // Polling-first (the socket.io default the working web app uses), then auto-upgrade to
    // websocket. websocket-ONLY connects the handshake but can silently fail to round-trip
    // data frames behind proxies (Railway) — the socket shows CONNECTED yet requests never
    // reach the server and no reply returns. Polling guarantees delivery; ws is an upgrade.
    transports: ['polling', 'websocket'],
    auth: { token },
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
  });
  return {
    on: (event, cb) => {
      if (event === MANAGER_EVENT) socket.io.on(MANAGER_EVENT, cb as any);
      else socket.on(event, cb as any);
    },
    off: (event, cb) => {
      if (event === MANAGER_EVENT) socket.io.off(MANAGER_EVENT, cb as any);
      else socket.off(event, cb as any);
    },
    emit: (event, payload) => { socket.emit(event, payload); },
    connect: () => { socket.connect(); },
    disconnect: () => { socket.disconnect(); },
  };
}

/**
 * The v3 socket (socket.md: `io(url, { auth: { token, wire: 3 } })`) behind the AckSocket port the v3 clients
 * use. Acks go through socket.io's own `timeout(ms).emitWithAck`, which rejects when the server never answers;
 * sendAcked turns that into CLIENT_TIMEOUT. The caller owns connect().
 */
export function createV3Socket(token: () => string | null): import('./setClient').AckSocket & { connect(): void; disconnect(): void; readonly active: boolean; readonly waiting: boolean } {
  const socket = io(BACKEND_URL, {
    transports: ['polling', 'websocket'],
    // RA-6: read at every handshake, so a reconnect after a refresh carries the current token, never the first one.
    auth: (cb: (a: object) => void) => cb({ token: token() ?? '', wire: 3 }),
    autoConnect: false,
    reconnection: true,
    // RA-6: a set can outlast any blip; the socket keeps trying (capped backoff) until the session closes it.
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 30_000,
  });
  return {
    on: (event, cb) => { socket.on(event, cb as any); },
    off: (event, cb) => { socket.off(event, cb as any); },
    emit: (event, payload) => { socket.emit(event, payload); },
    emitWithAck: (event, payload, timeoutMs) => socket.timeout(timeoutMs).emitWithAck(event, payload),
    connect: () => { socket.connect(); },
    disconnect: () => { socket.disconnect(); },
    // RA-30: false once socket.io will not reconnect by itself (a refused handshake, a server disconnect).
    get active() { return socket.active; },
    // MB-1010: between two tries of socket.io's own reconnect (private in its types: neither open nor opening).
    get waiting() { return socket.active && !socket.connected && (socket.io as unknown as { _readyState: string })._readyState === 'closed'; },
  };
}
