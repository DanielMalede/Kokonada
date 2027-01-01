// A stateful fake of the server's account routes at the level of `fetch` (backend/app/routes/auth.js, services/auth/emailAccounts.js,
// accountChanges): the real port, the real REST client and the real session run over it. It keeps the accounts, the mailed codes
// (5 wrong tries block one, 30 s between sends, 5 sends an hour), the sessions by epoch, the nonces and the wrong-password count,
// and answers with the server's own statuses and bodies. `mails` is the person's inbox. Not a test file.
type Row = { id: string; email: string; password: string; verified: boolean; epoch: number; /** Google opens it too (H-69). */ google?: boolean };
type Code = { code: string; at: number; tries: number; dead: boolean; to: string };
type Answer = { status: number; body: unknown };
export type Mail = { to: string; purpose: string; code: string; lang: string };

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
export const eraseTokenOf = (id: string) => `${b64({ alg: 'HS256' })}.${b64({ typ: 'erase', sub: id, exp: 1_900_000_000 })}.sig`;
const ok = (body: unknown = {}, status = 200): Answer => ({ status, body });
const no = (status: number, code: string, more: object = {}): Answer => ({ status, body: { code, ...more } });
const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();
const looksRight = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
const FREE_TRIES = 5;

export class FakeAuthServer {
  clock = 1_000_000;
  online = true;
  rows: Row[] = [];
  mails: Mail[] = [];
  log: Array<{ route: string; body: any; bearer: string | null }> = [];
  /** The next answer of a route, whatever it would have been (a limit in front of the router, a 5xx). */
  next = new Map<string, Answer>();
  /** The route does its work and its answer never arrives. */
  loseAnswerOf: string | null = null;
  /** No signature of this phone holds. */
  refusesPhone = false;
  /** Redis cannot mark a nonce as used (RA-317). */
  nonceStoreDown = false;
  wrongTries = 0;
  loggedOut: string[] = [];
  private codes = new Map<string, Code>();
  private sends = new Map<string, number[]>();
  private access = new Map<string, { id: string; epoch: number }>();
  private refresh = new Map<string, { id: string; epoch: number }>();
  private resets = new Map<string, { id: string; epoch: number }>();
  private stepUps = new Set<string>();
  private nonces = new Set<string>();
  private pendingMail = new Map<string, string>();
  private n = 0;

  /** What the person reads in their inbox. */
  lastCode(to: string, purpose: string): string { return [...this.mails].reverse().find((m) => m.to === to && m.purpose === purpose)?.code ?? ''; }
  sent(route: string) { return this.log.filter((l) => l.route === route); }
  account(email: string, password: string): Row {
    this.n += 1;
    const row: Row = { id: this.n.toString(16).padStart(24, 'a'), email, password, verified: true, epoch: 0 };
    this.rows.push(row);
    return row;
  }

  readonly fetch = async (url: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) => {
    const path = url.replace(/^https?:\/\/[^/]+/, '');
    const route = `${init.method ?? 'GET'} ${path}`;
    const body = init.body ? JSON.parse(init.body) : {};
    const bearer = init.headers?.Authorization?.replace(/^Bearer /, '') ?? null;
    this.log.push({ route, body, bearer });
    if (!this.online) throw new TypeError('Network request failed');
    const planned = this.next.get(route);
    this.next.delete(route);
    const a = planned ?? this.answer(route, body, bearer, init.headers?.['X-Step-Up-Token'] ?? null);
    if (this.loseAnswerOf === route) { this.loseAnswerOf = null; throw new TypeError('Network request failed'); }
    return { status: a.status, ok: a.status < 300, json: async () => a.body };
  };

  private mint(kind: string) { this.n += 1; return `${kind}-${this.n}`; }
  private find(email: string) { return this.rows.find((r) => r.email === email); }
  private person(bearer: string | null): Row | null {
    const t = bearer ? this.access.get(bearer) : undefined;
    const row = t && this.rows.find((r) => r.id === t.id);
    return row && t.epoch === row.epoch ? row : null;
  }

  private mail(key: string, purpose: string, to: string | null, lang: unknown): Answer {
    const at = (this.sends.get(key) ?? []).filter((t) => this.clock - t < 3_600_000);
    if (at.length && this.clock - at[at.length - 1] < 30_000) return ok({}, 202); // held back, and the answer does not say so
    if (at.length >= 5) return no(429, 'SENDS_LIMITED', { retryAfterSec: 900 });
    this.sends.set(key, [...at, this.clock]);
    this.n += 1;
    const code = String(200_000 + this.n * 7919).slice(0, 6);
    if (to) {
      this.codes.set(key, { code, at: this.clock, tries: 0, dead: false, to });
      this.mails.push({ to, purpose, code, lang: lang === 'en' ? 'en' : 'he' });
    }
    return ok({}, 202);
  }
  private check(key: string, code: unknown, accept = true): Answer | null {
    const c = this.codes.get(key);
    if (!c) return no(400, 'CODE_EXPIRED');
    if (c.dead) return no(400, 'CODE_LOCKED');
    if (this.clock - c.at > 600_000) return no(400, 'CODE_EXPIRED');
    if (c.code !== code || !accept) {
      c.tries += 1;
      if (c.tries >= 5) { c.dead = true; return no(400, 'CODE_LOCKED'); }
      return no(400, 'CODE_WRONG', { triesLeft: 5 - c.tries });
    }
    this.codes.delete(key);
    return null;
  }

  /** 'bound', 'none' for a request with no installation, or the refusal. */
  private phone(i: any, email: string): 'bound' | 'none' | Answer {
    if (i === undefined || i === null) return 'none';
    const held = this.nonces.delete(i.nonce);
    if (this.nonceStoreDown) return no(503, 'UNAVAILABLE', { retryAfterSec: 5 });
    return held && !this.refusesPhone && i.sig === `sig(sign_in password:${email} ${i.nonce})` ? 'bound' : no(400, 'BAD_REQUEST');
  }
  private session(row: Row, bound: boolean): Answer {
    const token = this.mint('acc');
    const refreshToken = this.mint('krt');
    this.access.set(token, { id: row.id, epoch: row.epoch });
    this.refresh.set(refreshToken, { id: row.id, epoch: row.epoch });
    return ok({ token, refreshToken, eraseToken: bound ? eraseTokenOf(row.id) : null, user: { id: row.id, displayName: '', email: row.email, googleLinked: !!row.google, previousPhone: null } });
  }
  private password(row: Row, typed: unknown): Answer | null {
    if (this.wrongTries >= FREE_TRIES) return no(429, 'RATE_LIMITED', { retryAfterSec: 900 });
    if (typed === row.password) { this.wrongTries = 0; return null; }
    this.wrongTries += 1;
    return no(401, 'WRONG_PASSWORD');
  }
  private weak(pw: unknown, email: string) { return typeof pw !== 'string' || pw.length < 10 || pw.includes(email.split('@')[0]); }

  private answer(route: string, b: any, bearer: string | null, stepUp: string | null): Answer {
    const email = norm(b.email);
    const row = this.find(email);
    switch (route) {
      case 'POST /api/auth/nonce': { const nonce = this.mint('n'); this.nonces.add(nonce); return ok({ nonce, expiresAt: 'x' }); }
      case 'POST /api/auth/signup': {
        if (!looksRight(email)) return no(400, 'INVALID_EMAIL');
        if (this.weak(b.password, email)) return no(400, 'WEAK_PASSWORD');
        if (row?.verified) return ok({}, 202);
        if (!row) this.account(email, b.password).verified = false;
        return this.mail(`signup:${email}`, 'signup', email, b.lang);
      }
      case 'POST /api/auth/verify': {
        const bad = this.check(`signup:${email}`, b.code, !!row && row.password === b.password);
        if (bad || !row) return bad ?? no(400, 'CODE_EXPIRED');
        row.verified = true; // before the phone is looked at, as the server does
        const p = this.phone(b.installation, email);
        return typeof p === 'object' ? p : this.session(row, p === 'bound');
      }
      case 'POST /api/auth/code/resend':
        return b.purpose === 'reset' ? this.mail(`reset:${email}`, 'reset', row ? email : null, b.lang) : this.mail(`signup:${email}`, 'signup', row && !row.verified ? email : null, b.lang);
      case 'POST /api/auth/login': {
        if (this.wrongTries >= FREE_TRIES) return no(429, 'RATE_LIMITED', { retryAfterSec: 900 });
        if (!row || row.password !== b.password) { this.wrongTries += 1; return no(401, 'INVALID_CREDENTIALS'); }
        if (!row.verified) { this.mail(`signup:${email}`, 'signup', email, undefined); return no(403, 'UNVERIFIED'); }
        const p = this.phone(b.installation, email);
        if (typeof p === 'object') return p;
        this.wrongTries = 0;
        return this.session(row, p === 'bound');
      }
      case 'POST /api/auth/password/reset/request': return this.mail(`reset:${email}`, 'reset', row ? email : null, b.lang);
      case 'POST /api/auth/password/reset/verify': {
        const bad = this.check(`reset:${email}`, b.code);
        if (bad || !row) return bad ?? no(400, 'CODE_EXPIRED');
        const resetToken = this.mint('rst');
        this.resets.set(resetToken, { id: row.id, epoch: row.epoch });
        return ok({ resetToken });
      }
      case 'POST /api/auth/password/reset/confirm': {
        const t = bearer ? this.resets.get(bearer) : undefined;
        const who = t && this.rows.find((r) => r.id === t.id);
        if (!who || t.epoch !== who.epoch) return no(401, 'UNAUTHENTICATED');
        if (this.weak(b.newPassword, who.email)) return no(400, 'WEAK_PASSWORD');
        who.password = b.newPassword; who.verified = true; who.epoch += 1;
        return this.session(who, false);
      }
      case 'POST /api/auth/refresh': {
        const t = this.refresh.get(b.refreshToken);
        const who = t && this.rows.find((r) => r.id === t.id);
        this.refresh.delete(b.refreshToken);
        if (!who || t.epoch !== who.epoch) return no(401, 'SESSION_REVOKED');
        const s = this.session(who, false).body as { token: string; refreshToken: string };
        return ok({ token: s.token, refreshToken: s.refreshToken });
      }
      default: break;
    }
    const me = this.person(bearer);
    if (!me) return no(401, 'UNAUTHENTICATED');
    const newPhoneAsks = (action: string) => (stepUp !== null && this.stepUps.delete(`${stepUp} ${action}`) ? null : no(403, 'STEP_UP_REQUIRED'));
    switch (route) {
      case 'POST /api/auth/logout': this.loggedOut.push(bearer!); this.access.delete(bearer!); this.refresh.delete(b.refreshToken); return ok({ message: 'x' });
      case 'POST /api/auth/step-up/code': return this.mail(`step_up:${me.id}:${b.action}`, `step_up ${b.action}`, me.email, b.lang);
      case 'POST /api/auth/step-up/verify': {
        const bad = this.check(`step_up:${me.id}:${b.action}`, b.code);
        if (bad) return bad;
        const token = this.mint('su');
        this.stepUps.add(`${token} ${b.action}`);
        return ok({ stepUpToken: token });
      }
      case 'POST /api/auth/password/change': {
        const bad = newPhoneAsks('password') ?? this.password(me, b.currentPassword);
        if (bad) return bad;
        if (this.weak(b.newPassword, me.email)) return no(400, 'WEAK_PASSWORD');
        me.password = b.newPassword; me.epoch += 1;
        return this.session(me, true);
      }
      case 'POST /api/auth/email/change/request': {
        const bad = newPhoneAsks('email') ?? this.password(me, b.currentPassword);
        if (bad) return bad;
        const to = norm(b.newEmail);
        if (!looksRight(to) || to === me.email) return no(400, 'INVALID_EMAIL');
        this.pendingMail.set(me.id, to);
        return this.mail(`change:${me.id}`, 'email_change', to, b.lang);
      }
      case 'POST /api/auth/email/change/confirm': {
        const bad = this.check(`change:${me.id}`, b.code);
        if (bad) return bad;
        const to = this.pendingMail.get(me.id)!;
        if (this.find(to)) return no(409, 'CONFLICT');
        me.email = to; me.google = false; me.epoch += 1; // H-40: Google was of the old address
        return this.session(me, true);
      }
      default: return no(404, 'NOT_FOUND');
    }
  }
}
