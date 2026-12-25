// A stateful fake of the account port with the contract's real rules (http.md H-30..H-49): a pending signup is
// verified by a 6-digit code (5 wrong tries cancel it, 10 minutes expire it, a new send replaces it, 5 sends per
// hour), a wrong password counts against a limit, a new phone needs a step-up token for the sensitive calls, and a
// deletion leaves a receipt that turns "done" when the fake server is told to finish it. Not a test file.
import type { Lang } from '../../../../net/wire';
import type {
  AccountPort, AccountSession, DevicePort, DeviceResult, GoogleOutcome, PortResult, Proof, PurposeOfCode, StepUpAction,
} from '../../accountPort';
import type { OnPhoneExport } from '../../../../storage/wordsStore';

type Code = { code: string; at: number; tries: number; locked: boolean };
type Row = { password: string; verified: boolean; code: Code | null; sends: number; failedLogins: number };

const OK = <T,>(data: T): PortResult<T> => ({ ok: true, data });
const FAIL = (code: string, more: { retryAfterSec?: number; triesLeft?: number } = {}): PortResult<never> => ({ ok: false, code, ...more });

export const CODE_TTL_MS = 10 * 60 * 1000;
export const CODE_TRIES = 5;
export const SENDS_PER_HOUR = 5;
export const PASSWORD_TRIES = 5;

export class FakeAccount implements AccountPort {
  online = true;
  clock = 1_000_000;
  /** What the next Google step answers. */
  googleNext: GoogleOutcome = { type: 'signedIn', session: { id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null } };
  /** The signed-in account (null = signed out). */
  current: AccountSession | null = null;
  users = new Map<string, Row>();
  stepUpCodes = new Map<StepUpAction, Code>();
  stepUpTokens = new Set<string>();
  password = 'correct horse battery';
  passwordTries = 0;
  deletion: { receipt: string; state: 'pending' | 'done' } | null = null;
  exportsMade = 0;
  heldDeleted = 0;
  /** The server finishes a deletion right after accepting it (false: it stays pending until a test says so). */
  deletionCompletes = true;
  signedOut = 0;
  /** The password each verify call carried (H-31 sends it with the code). */
  verifyPasswords: string[] = [];
  calls: string[] = [];
  private seq = 0;

  session() { return this.current; }

  private net<T>(name: string): PortResult<T> | null {
    this.calls.push(name);
    return this.online ? null : FAIL('NETWORK');
  }
  private mint(): string { this.seq += 1; return String(100000 + this.seq * 7919 % 899999).slice(0, 6); }
  private issue(row: Row): string { row.sends += 1; const code = this.mint(); row.code = { code, at: this.clock, tries: 0, locked: false }; return code; }

  /** The code the last mail carried (a test reads it like the person reads their inbox). */
  lastCode(email: string): string { return this.users.get(email)?.code?.code ?? ''; }

  async signInGoogle(_lang: Lang): Promise<GoogleOutcome> {
    this.calls.push('google');
    if (!this.online) return { type: 'failed', kind: 'network' };
    if (this.googleNext.type === 'signedIn') this.current = this.googleNext.session;
    return this.googleNext;
  }
  async signOut() { this.calls.push('signOut'); this.signedOut += 1; this.current = null; }

  async signup(email: string, password: string, _lang: Lang) {
    const off = this.net<Record<string, never>>('signup'); if (off) return off;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return FAIL('INVALID_EMAIL');
    if (password.length < 10 || password.length > 128 || /^(password|12345678)/i.test(password) || password.includes(email.split('@')[0])) return FAIL('WEAK_PASSWORD');
    const known = this.users.get(email);
    if (known?.verified) return OK({}); // the same 202 for an address that has an account (no hint)
    if (known) { if (known.sends >= SENDS_PER_HOUR) return OK({}); this.issue(known); return OK({}); }
    const row: Row = { password, verified: false, code: null, sends: 0, failedLogins: 0 };
    this.users.set(email, row);
    this.issue(row);
    return OK({});
  }

  async verify(email: string, code: string, password: string): Promise<PortResult<AccountSession>> {
    const off = this.net<AccountSession>('verify'); if (off) return off;
    this.verifyPasswords.push(password);
    const row = this.users.get(email);
    const c = row?.code;
    if (!row || !c) return FAIL('CODE_STALE');
    if (c.locked) return FAIL('CODE_LOCKED');
    if (this.clock - c.at > CODE_TTL_MS) return FAIL('CODE_EXPIRED');
    if (code !== c.code || password !== row.password) {
      c.tries += 1;
      if (c.tries >= CODE_TRIES) { c.locked = true; return FAIL('CODE_LOCKED'); }
      return FAIL('CODE_WRONG', { triesLeft: CODE_TRIES - c.tries });
    }
    row.verified = true; row.code = null;
    this.current = { id: 'u1', kind: 'email', email, newPhoneUntil: new Date(this.clock + 24 * 3600_000).toISOString() };
    return OK(this.current);
  }

  async resendCode(email: string, purpose: PurposeOfCode) {
    const off = this.net<Record<string, never>>('resend'); if (off) return off;
    const row = this.users.get(email);
    if (!row) return OK({});
    if (row.sends >= SENDS_PER_HOUR) return FAIL('SENDS_LIMITED', { retryAfterSec: 900 });
    if (purpose === 'signup' || purpose === 'reset') this.issue(row);
    return OK({});
  }

  async login(email: string, password: string): Promise<PortResult<AccountSession>> {
    const off = this.net<AccountSession>('login'); if (off) return off;
    const row = this.users.get(email);
    if (!row || row.password !== password) {
      if (row) row.failedLogins += 1;
      return row && row.failedLogins >= PASSWORD_TRIES ? FAIL('RATE_LIMITED', { retryAfterSec: 900 }) : FAIL('INVALID_CREDENTIALS');
    }
    if (!row.verified) { this.issue(row); return FAIL('UNVERIFIED'); }
    row.failedLogins = 0;
    this.current = { id: 'u1', kind: 'email', email, newPhoneUntil: new Date(this.clock + 24 * 3600_000).toISOString() };
    return OK(this.current);
  }

  async resetRequest(email: string) {
    const off = this.net<Record<string, never>>('resetRequest'); if (off) return off;
    const row = this.users.get(email);
    if (row?.verified) this.issue(row);
    return OK({}); // 202 always; the same for an unknown address
  }
  async resetVerify(email: string, code: string): Promise<PortResult<{ resetToken: string }>> {
    const off = this.net<{ resetToken: string }>('resetVerify'); if (off) return off;
    const row = this.users.get(email); const c = row?.code;
    if (!row || !c) return FAIL('CODE_STALE');
    if (c.locked) return FAIL('CODE_LOCKED');
    if (this.clock - c.at > CODE_TTL_MS) return FAIL('CODE_EXPIRED');
    if (code !== c.code) { c.tries += 1; if (c.tries >= CODE_TRIES) { c.locked = true; return FAIL('CODE_LOCKED'); } return FAIL('CODE_WRONG', { triesLeft: CODE_TRIES - c.tries }); }
    row.code = null;
    return OK({ resetToken: `reset:${email}` });
  }
  async resetConfirm(resetToken: string, newPassword: string): Promise<PortResult<AccountSession>> {
    const off = this.net<AccountSession>('resetConfirm'); if (off) return off;
    const email = resetToken.replace(/^reset:/, '');
    const row = this.users.get(email);
    if (!row) return FAIL('BAD_REQUEST');
    if (newPassword.length < 10) return FAIL('WEAK_PASSWORD');
    row.password = newPassword;
    this.current = null; // every device is signed out, this one too (H-37)
    return OK({ id: 'u1', kind: 'email', email, newPhoneUntil: null });
  }

  private needsStepUp(proof: Proof): boolean { return !!this.current?.newPhoneUntil && Date.parse(this.current.newPhoneUntil) > this.clock && !proof.stepUpToken; }
  private checkPassword(p: Proof): PortResult<never> | null {
    if (this.current?.kind !== 'email' || p.password === undefined) return null; // a screen-lock confirmation sends no password
    if (this.passwordTries >= PASSWORD_TRIES) return FAIL('RATE_LIMITED', { retryAfterSec: 900 });
    if (p.password !== this.password) { this.passwordTries += 1; return FAIL('WRONG_PASSWORD'); }
    this.passwordTries = 0;
    return null;
  }

  async changePassword(current: string, next: string, proof: Proof): Promise<PortResult<AccountSession>> {
    const off = this.net<AccountSession>('changePassword'); if (off) return off;
    if (this.needsStepUp(proof)) return FAIL('STEPUP_REQUIRED');
    const bad = this.checkPassword({ password: current }); if (bad) return bad;
    if (next.length < 10) return FAIL('WEAK_PASSWORD');
    if (this.current?.email && next.includes(this.current.email.split('@')[0])) return FAIL('WEAK_PASSWORD');
    this.password = next;
    return OK(this.current!);
  }
  async requestEmailChange(current: string, newEmail: string, proof: Proof) {
    const off = this.net<Record<string, never>>('requestEmailChange'); if (off) return off;
    if (this.needsStepUp(proof)) return FAIL('STEPUP_REQUIRED');
    if (this.current?.kind === 'google') return FAIL('GOOGLE_ACCOUNT');
    const bad = this.checkPassword({ password: current }); if (bad) return bad;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(newEmail)) return FAIL('INVALID_EMAIL');
    if (newEmail === this.current?.email) return FAIL('SAME_EMAIL');
    this.pendingEmail = { email: newEmail, code: this.mint(), tries: 0 };
    return OK({});
  }
  pendingEmail: { email: string; code: string; tries: number } | null = null;
  async confirmEmailChange(code: string): Promise<PortResult<AccountSession>> {
    const off = this.net<AccountSession>('confirmEmailChange'); if (off) return off;
    const p = this.pendingEmail;
    if (!p) return FAIL('CODE_STALE');
    if (code !== p.code) { p.tries += 1; return FAIL('CODE_WRONG', { triesLeft: CODE_TRIES - p.tries }); }
    const me = this.current!;
    for (const [sub, id] of this.googleOwners) if (id === me.id) this.googleOwners.delete(sub); // H-40: Google was of the old address
    this.current = { ...me, email: p.email, ...(me.kind === 'email' ? { googleLinked: false } : {}) };
    this.pendingEmail = null;
    return OK(this.current);
  }
  /** H-69: the account picked in Google's window; null: the window was closed, 'failed': Google did not answer. */
  googlePicked: { sub: string; email: string; verified: boolean } | null | 'failed' = { sub: 'g-1', email: 'me@example.com', verified: true };
  /** Whose each Google id is on the server (another account's id for one that is taken). */
  googleOwners = new Map<string, string>();
  windows = 0;
  async linkGoogle(proof: Proof): Promise<PortResult<{ googleLinked: boolean }>> {
    this.windows += 1; // Google's window comes first; it needs no server of ours
    const g = this.googlePicked;
    if (g === 'failed') return FAIL('GOOGLE_FAILED');
    if (!g) return FAIL('CANCELLED');
    const off = this.net<{ googleLinked: boolean }>('linkGoogle'); if (off) return off;
    if (this.needsStepUp(proof)) return FAIL('STEPUP_REQUIRED');
    if (proof.stepUpToken && !(proof.stepUpToken.startsWith('stepup:google_link:') && this.stepUpTokens.delete(proof.stepUpToken))) return FAIL('STEPUP_REQUIRED');
    const me = this.current;
    if (me?.kind !== 'email') return FAIL('GOOGLE_ACCOUNT');
    if (!g.verified) return FAIL('GOOGLE_UNVERIFIED');
    if (g.email.toLowerCase() !== me.email.toLowerCase()) return FAIL('GOOGLE_OTHER_EMAIL');
    const owner = this.googleOwners.get(g.sub);
    if (owner !== undefined && owner !== me.id) return FAIL('GOOGLE_TAKEN');
    this.googleOwners.set(g.sub, me.id);
    this.current = { ...me, googleLinked: true };
    return OK({ googleLinked: true });
  }
  async unlinkGoogle(proof: Proof): Promise<PortResult<{ googleLinked: boolean }>> {
    const off = this.net<{ googleLinked: boolean }>('unlinkGoogle'); if (off) return off;
    if (this.needsStepUp(proof)) return FAIL('STEPUP_REQUIRED');
    if (proof.stepUpToken && !(proof.stepUpToken.startsWith('stepup:google_unlink:') && this.stepUpTokens.delete(proof.stepUpToken))) return FAIL('STEPUP_REQUIRED');
    const me = this.current;
    if (me?.kind !== 'email') return FAIL('GOOGLE_ACCOUNT');
    for (const [sub, id] of this.googleOwners) if (id === me.id) this.googleOwners.delete(sub);
    this.current = { ...me, googleLinked: false };
    this.socketEvent?.('disconnect'); // H-70 ends every session, and this phone goes on with a new one (SEC-BP-18)
    queueMicrotask(() => this.socketEvent?.('connect'));
    return OK({ googleLinked: false });
  }
  revoked: Array<'user' | 'not_me'> = [];
  /** The refusal the server answers H-42 with: 'CONFLICT' for a session bound to no phone. */
  revokeRefusal: string | null = null;
  /** What this phone's socket sees: the server closes the one opened under the old epoch (BE-856), and it connects again. */
  socketEvent: ((event: 'disconnect' | 'connect') => void) | null = null;
  async revokeOthers(reason: 'user' | 'not_me'): Promise<PortResult<AccountSession>> {
    const off = this.net<AccountSession>('revokeOthers'); if (off) return off;
    if (this.revokeRefusal) return FAIL(this.revokeRefusal);
    this.revoked.push(reason);
    this.socketEvent?.('disconnect');
    queueMicrotask(() => this.socketEvent?.('connect'));
    return OK(this.current!);
  }

  async stepUpCode(action: StepUpAction) {
    const off = this.net<Record<string, never>>('stepUpCode'); if (off) return off;
    const prev = this.stepUpCodes.get(action);
    if ((prev?.tries ?? 0) >= 99) return FAIL('SENDS_LIMITED', { retryAfterSec: 900 });
    this.stepUpCodes.set(action, { code: this.mint(), at: this.clock, tries: 0, locked: false });
    return OK({});
  }
  lastStepUpCode(action: StepUpAction): string { return this.stepUpCodes.get(action)?.code ?? ''; }
  async stepUpVerify(action: StepUpAction, code: string): Promise<PortResult<{ stepUpToken: string }>> {
    const off = this.net<{ stepUpToken: string }>('stepUpVerify'); if (off) return off;
    const c = this.stepUpCodes.get(action);
    if (!c) return FAIL('CODE_STALE');
    if (c.locked) return FAIL('CODE_LOCKED');
    if (this.clock - c.at > CODE_TTL_MS) return FAIL('CODE_EXPIRED');
    if (code !== c.code) {
      c.tries += 1;
      if (c.tries >= CODE_TRIES) { c.locked = true; return FAIL('CODE_LOCKED'); }
      return FAIL('CODE_WRONG', { triesLeft: CODE_TRIES - c.tries });
    }
    const token = `stepup:${action}:${this.stepUpTokens.size + 1}`;
    this.stepUpTokens.add(token);
    return OK({ stepUpToken: token });
  }

  async deleteAccount(proof: Proof): Promise<PortResult<{ receipt: string }>> {
    const off = this.net<{ receipt: string }>('deleteAccount'); if (off) return off;
    if (this.needsStepUp(proof)) return FAIL('STEPUP_REQUIRED');
    if (proof.stepUpToken && !this.stepUpTokens.delete(proof.stepUpToken)) return FAIL('WRONG_TOKEN_TYPE');
    const bad = proof.stepUpToken ? null : this.checkPassword(proof); if (bad) return bad;
    this.deletion = { receipt: 'rcpt-1', state: this.deletionCompletes ? 'done' : 'pending' };
    this.current = null;
    return OK({ receipt: 'rcpt-1' });
  }
  async deletionStatus(receipt: string): Promise<PortResult<{ state: 'pending' | 'done' }>> {
    const off = this.net<{ state: 'pending' | 'done' }>('deletionStatus'); if (off) return off;
    if (!this.deletion || this.deletion.receipt !== receipt) return FAIL('NOT_FOUND');
    return OK({ state: this.deletion.state });
  }
  async deleteHeldHealthData(): Promise<PortResult<Record<string, never>>> {
    const off = this.net<Record<string, never>>('deleteHeld'); if (off) return off;
    this.heldDeleted += 1;
    return OK({});
  }
  /** What Google's window answers when it is asked who this is. */
  googleConfirm: 'ok' | 'CANCELLED' | 'WRONG_ACCOUNT' = 'ok';
  async confirmIdentity(proof: Proof): Promise<PortResult<Record<string, never>>> {
    const off = this.net<Record<string, never>>('confirmIdentity'); if (off) return off;
    if (proof.google) return this.googleConfirm === 'ok' ? OK({}) : FAIL(this.googleConfirm);
    if (this.current?.kind !== 'email' || proof.password === undefined) return FAIL('NOT_BUILT');
    return this.checkPassword(proof) ?? OK({});
  }
  async exportData(proof: Proof): Promise<PortResult<{ handle: string; sizeLabel: string }>> {
    const off = this.net<{ handle: string; sizeLabel: string }>('exportData'); if (off) return off;
    if (this.needsStepUp(proof)) return FAIL('STEPUP_REQUIRED');
    if (proof.stepUpToken && !this.stepUpTokens.delete(proof.stepUpToken)) return FAIL('WRONG_TOKEN_TYPE');
    const bad = proof.stepUpToken ? null : this.checkPassword(proof); if (bad) return bad;
    this.exportsMade += 1;
    return OK({ handle: `export-${this.exportsMade}`, sizeLabel: '48 KB' });
  }
}

export class FakeDevice implements DevicePort {
  mail = true;
  mails: Array<{ to: string; subject: string; body: string }> = [];
  copied: string[] = [];
  settingsOpened = 0;
  exportSaved: string[] = [];
  exportShared: string[] = [];

  async openMail(to: string, subject: string, body: string) { if (!this.mail) return false; this.mails.push({ to, subject, body }); return true; }
  /** Who told the person: true, nobody yet; 'shown', the phone itself; false, nothing was copied. */
  copyAnswer: boolean | 'shown' = true;
  async copy(text: string) { this.copied.push(text); return this.copyAnswer; }
  async openSettings() { this.settingsOpened += 1; }
  /** The picture a share leaves on the phone for the receiving app. */
  leftFile = false;
  async clearShared() { this.leftFile = false; }
  /** What the file written on the phone would hold of the person's own words (read here, as the writer does). */
  exportWords: Array<{ momentId: string; text: string }> = [];
  exportSpace = true;
  /** What the phone answers instead of taking the file. */
  exportAnswer: DeviceResult | null = null;
  private keep(onPhone: OnPhoneExport) { this.exportWords = onPhone.map((r) => ({ momentId: r.momentId, text: r.words.read() })); }
  async saveExport(handle: string, onPhone: OnPhoneExport): Promise<DeviceResult> {
    if (this.exportAnswer) return this.exportAnswer;
    if (!this.exportSpace) return 'no_space';
    this.exportSaved.push(handle); this.keep(onPhone); return 'ok';
  }
  async shareExport(handle: string, onPhone: OnPhoneExport): Promise<DeviceResult> {
    if (this.exportAnswer) return this.exportAnswer;
    this.exportShared.push(handle); this.keep(onPhone); return 'ok';
  }
  supportDetails() { return 'Kokonada 1.0 · Pixel 8 · Android 15'; }
}
