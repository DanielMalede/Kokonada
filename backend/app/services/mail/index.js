'use strict';

// The account mail interface (track 6; docs/contracts/README.md OPEN-17, parameters.md P-31).
//
// There is no mail provider yet: choosing one is a new recipient (T3, owner (c)). Until then production holds
// the no-op transport, which delivers nothing, and isDeliverable() is false so no flow ever waits on a mail that
// cannot arrive (step-up is not demanded while nothing can be delivered). The memory transport exists only for
// tests and cannot be wired outside NODE_ENV=test.
//
// A mail carries a kind and its variables; the copy is the provider's template, written when the provider is
// chosen (no health word, no link that carries a code, no tracking: dev-spec "המיילים"). Nothing here logs an
// address, a code or a token.

const KINDS = Object.freeze([
  'code',             // a 6-digit code: vars { purpose: 'signup'|'reset'|'email_change'|'step_up', code }
  'account_exists',   // signup for an email that already has an account: vars { provider: 'password'|'google' }
  'password_changed', // after every reset or change
  'email_changed',    // mail 9, to the OLD address: vars { at, model, undoToken, undoUntil }
  'google_linked',    // a Google sign-in was added to the account (H-69): vars { at, model }
  'google_unlinked',  // and taken off (H-70): vars { at, model }
  'export_prepared',  // mail 10, on every export: vars { at, model }
  'sign_in_without_phone', // a sign-in that named no phone, on an account that has one (SEC-BP-5): vars { at }
]);

const noopTransport = Object.freeze({
  deliverable: false,
  async deliver() { return false; },
});

let transport = noopTransport;

// RA-19: a provider that never answers must not hold a request open: every flow awaits the send, so the send is cut
// at a deadline and answers { sent: false } like any other failure. A real provider answers in well under this.
const DELIVER_DEADLINE_MS = 10000;
let deadlineMs = DELIVER_DEADLINE_MS;

function isTestEnv() {
  return process.env.NODE_ENV === 'test';
}

function current() {
  // A test transport left over is never trusted outside tests.
  return isTestEnv() ? transport : noopTransport;
}

function isDeliverable() {
  return current().deliverable === true;
}

const TIMED_OUT = Symbol('mail deliver timed out');

async function send(kind, { to, lang = 'he', vars = {} } = {}) {
  if (!KINDS.includes(kind)) throw new TypeError('unknown mail kind');
  if (typeof to !== 'string' || to.length === 0) throw new TypeError('mail needs an address');
  const t = current();
  let timer;
  try {
    const deadline = new Promise((resolve) => { timer = setTimeout(() => resolve(TIMED_OUT), deadlineMs); });
    const delivered = await Promise.race([t.deliver({ kind, to, lang, vars: { ...vars } }), deadline]);
    if (delivered === TIMED_OUT) {
      console.warn(`[mail] deliver outcome=timeout kind=${kind}`);
      return { sent: false };
    }
    return { sent: delivered === true };
  } catch (err) {
    // The error's class only: a transport message can quote the address.
    const name = typeof err?.name === 'string' && /^[A-Za-z]+$/.test(err.name) ? err.name : 'Error';
    console.warn(`[mail] deliver outcome=failed kind=${kind} error=${name}`);
    return { sent: false };
  } finally {
    clearTimeout(timer);
  }
}

function createMemoryTransport() {
  const sent = [];
  return {
    deliverable: true,
    sent,
    async deliver(message) { sent.push(message); return true; },
    last(kind) { return [...sent].reverse().find((m) => !kind || m.kind === kind) || null; },
  };
}

function setTransportForTests(t) {
  if (!isTestEnv()) throw new Error('a test mail transport is wired only under NODE_ENV=test');
  if (!t || typeof t.deliver !== 'function') throw new TypeError('transport needs deliver()');
  transport = t;
}

function setDeadlineForTests(ms) {
  if (!isTestEnv()) throw new Error('a mail deadline is set only under NODE_ENV=test');
  deadlineMs = ms;
}

function resetTransportForTests() {
  transport = noopTransport;
  deadlineMs = DELIVER_DEADLINE_MS;
}

module.exports = { KINDS, send, isDeliverable, createMemoryTransport, setTransportForTests, setDeadlineForTests, resetTransportForTests, DELIVER_DEADLINE_MS };
