'use strict';

// The user's v3 sockets only (socket.md: set_ended reaches sockets whose wire >= 3). No io (a script, a worker) →
// nobody. Returns notify(event, payload) → a promise that settles once every socket was handed the event.

function v3Notifier(userId) {
  return (event, payload) => {
    // Lazy: the socket module drags the whole handler chain in.
    const io = require('../../sockets/index').getIo();
    if (!io) return Promise.resolve();
    return io.in(`user:${String(userId)}`).fetchSockets()
      .then((sockets) => { for (const s of sockets) if (Number(s?.data?.wire) >= 3) s.emit(event, payload); })
      .catch(() => {});
  };
}

/** A notifier whose sends are collected, so a caller can wait for all of them (`settle()`). */
function collectingNotifier(userId) {
  const send = v3Notifier(userId);
  const sent = [];
  return { notify: (e, p) => { sent.push(send(e, p)); }, settle: () => Promise.all(sent) };
}

module.exports = { v3Notifier, collectingNotifier };
