// P11 email accounts (prototype V.email, L476), behind EMAIL_ACCOUNTS_ENABLED: sign-up, sign-in, reset and the 6-digit code step.
// The form lives in this screen's memory. The signup password is handed to the store, which keeps it in memory only
// until the code is verified (signupSecret.ts, BE-494); it is never a route parameter, and it is dropped here on
// back and on unmount. The code is checked on its own after the sixth digit. Errors come from the server's `code`
// only (http.md): a wrong email or password is one generic line, and an unknown address looks like a known one.
// Layout from he-dark/email.json: a flowing screen (58 from the top, 22 each side, 12 apart): the back bar, the title (voice.m)
// 20 below it, the lines and glass fields (16 radius, 64 high at least), the one primary 50 high, text links under it. The
// pebble sits at its small scene at the top (52, 98, r 30). A field the server refused carries a 2 dp edge and a "!" hint.
import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Glyph, LateFade, PrimaryButton, Txt, useUi } from '../../../app/ui/primitives';
import { rgba, space } from '../../../app/theme/pebble';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import type { StrKey } from '../../../i18n/v3/t';
import { isolated } from '../../../i18n/v3/format';
import type { EmailMode, EmailResult } from '../../../state/v3/accountSlice';
import { QuietButton } from '../../../design/pg/components/Buttons';
import { codeDigits, CODE_LENGTH } from './codeDigits';
import { entryDraft, useDraftEnds } from '../../P12/v3/entryDraft';
import { mailAppAvailable, openMailApp } from './mailApp';
import { BackBar, BusyCta, EntryField, EntryFrame, GlassNote, LINK_CENTER, LINK_START, ScreenColumn } from '../../P12/v3/entryKit';

type Step = 'form' | 'code' | 'newpw';
/** What the form's own check found wrong, all at once (prototype :743-:747 FB); `at` is a fresh object per press so the cursor comes back. */
type FormBad = { mail: boolean; pw: boolean; at: object };
const NO_BAD: FormBad = { mail: false, pw: false, at: {} };
type Err = { key: StrKey; vars?: Record<string, string | number> } | null;

const MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const RESEND_WAIT_S = 30;
const MIN_PW = 10;
const FORM_COLUMN = { gap: space.s12 } as const;
/** The errors that belong to one field and read as its hint (prototype: FB.email, FB.pw), not as a note above the form. */
const MAIL_KEYS: StrKey[] = ['e.err.mail'];
const PW_KEYS: StrKey[] = ['e.err.short', 'e.err.weak'];

function errOf(r: Extract<EmailResult, { ok: false }>): Err {
  switch (r.code) {
    case 'NETWORK': return { key: 'e.err.offline' };
    case 'INVALID_CREDENTIALS': return { key: 'e.err.creds' };
    case 'RATE_LIMITED': return { key: 'e.err.limit' };
    case 'SENDS_LIMITED': return { key: 'e.err.sends' };
    case 'WEAK_PASSWORD': return { key: 'e.err.weak' };
    case 'INVALID_EMAIL': return { key: 'e.err.mail' };
    case 'CODE_WRONG': return { key: 'e.code.wrong', vars: { left: r.triesLeft ?? 0 } };
    case 'CODE_LOCKED': return { key: 'e.code.locked' };
    case 'CODE_EXPIRED': return { key: 'e.code.expired' };
    case 'CODE_STALE': return { key: 'e.code.stale' };
    default: return { key: 'e.err.server' }; // a code that was not judged is not called dead
  }
}

export function EmailScreen() {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  useDraftEnds();
  const [mailApp, setMailApp] = useState(false);
  const entry = useApp((s) => s.emailEntry);
  const inside = useApp((s) => !!s.emailEntry.lockEmail || !!s.session);
  const sheetOpen = useApp((s) => s.sheet !== null);
  const [mode, setMode] = useState<EmailMode>(entry.mode);
  const [step, setStep] = useState<Step>(entry.step);
  useEffect(() => {
    if (step !== 'code') return undefined;
    let live = true;
    void mailAppAvailable().then((ok) => { if (live) setMailApp(ok); });
    return () => { live = false; };
  }, [step]);
  const [email, setEmail] = useState(entry.lockEmail ?? '');
  const [pw, setPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [code, setCode] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Err>(null);
  const [bad, setBad] = useState<FormBad>(NO_BAD);
  const [unverified, setUnverified] = useState(false);
  const [wait, setWait] = useState(0);
  const alive = useRef(true);

  useEffect(() => () => { alive.current = false; a.emailForget(); }, [a]);
  useEffect(() => {
    if (wait <= 0) return undefined;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const text = (e: Err) => {
    if (!e) return '';
    if (e.key !== 'e.code.wrong') return tr(e.key, e.vars);
    const left = Number(e.vars?.left ?? 0);
    return tr('e.code.wrong', { tries: left === 1 ? tr('e.code.left1') : tr('e.code.leftN', { n: left }) });
  };
  const toMode = (m: EmailMode) => { a.emailForget(); if (m === 'reset') setPw(''); setMode(m); setStep('form'); setErr(null); setBad(NO_BAD); setCode(''); setUnverified(false); };
  const lockedCode = err?.key === 'e.code.locked' || err?.key === 'e.code.expired' || err?.key === 'e.code.stale';
  const finish = (r: EmailResult) => { if (!r.ok) setErr(errOf(r)); };
  // The store holds what the code step needs of the password (signupSecret.ts); this form lets go of it.
  const toCode = () => { setPw(''); setStep('code'); setWait(RESEND_WAIT_S); };
  // One request at a time (UI-993): the state alone let two taps inside one frame both through (two sign-ups, two codes
  // checked, which spends the tries); a request that threw was told to nobody.
  const inFlight = useRef(false);
  const withBusy = async (fn: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true); setErr(null); setBad(NO_BAD);
    try { await fn(); } catch { if (alive.current) setErr({ key: 'e.err.server' }); } finally { inFlight.current = false; if (alive.current) setBusy(false); }
  };

  const submitForm = () => withBusy(async () => {
    // Every wrong field is told at once; the cursor goes to the first (prototype :747).
    const mailWrong = !MAIL.test(email.trim());
    const pwWrong = mode === 'signup' && pw.length < MIN_PW;
    if (mailWrong || pwWrong) { setBad({ mail: mailWrong, pw: pwWrong, at: {} }); return; }
    if (mode === 'login') {
      const r = await a.emailLogin(email.trim(), pw);
      if (!r.ok && r.code === 'UNVERIFIED') { setUnverified(true); toCode(); return; }
      if (r.ok) entryDraft.clear(); // MB-836: as the Google sign-in (MB-830)
      finish(r);
    } else if (mode === 'signup') {
      const r = await a.emailSignup(email.trim(), pw);
      if (r.ok) toCode(); else finish(r);
    } else {
      const r = await a.resetRequest(email.trim());
      if (r.ok) toCode(); else finish(r);
    }
  });

  const submitCode = (value: string) => withBusy(async () => {
    const r = mode === 'reset' ? await a.resetVerify(email.trim(), value) : await a.emailVerify(email.trim(), value);
    // A code that was not judged stays in the field for "check again" (prototype ecode); any other is done with.
    if (r.ok || r.code.startsWith('CODE_')) setCode('');
    if (r.ok) { if (mode === 'reset') setStep('newpw'); else entryDraft.clear(); } else finish(r);
  });

  const onCode = (v: string) => {
    const digits = codeDigits(v);
    setCode(digits);
    if (digits.length === CODE_LENGTH && !lockedCode) void submitCode(digits);
  };

  const resend = () => withBusy(async () => {
    const r = await a.emailResend(email.trim(), mode === 'reset' ? 'reset' : 'signup');
    if (r.ok) { setWait(RESEND_WAIT_S); setCode(''); } else finish(r);
  });

  const savePw = () => withBusy(async () => {
    if (newPw.length < MIN_PW) { setErr({ key: 'e.err.short' }); return; }
    const r = await a.resetConfirm(newPw);
    if (r.ok) { setNewPw(''); setPw(''); setMode('login'); setStep('form'); return; }
    finish(r);
    if (r.code.startsWith('CODE_')) { setNewPw(''); setStep('form'); } // what the code allowed ran out: the form sends a new one
  });

  // The bar and Android's back are one (prototype :503, :992): a code goes back to its form and "forgot" to the log-in; a form that was opened
  // with its address, or from inside the app, is left at once.
  const goBack = () => {
    if (inside) a.emailBack();
    else if (step === 'code') { a.emailForget(); setStep('form'); setCode(''); setErr(null); }
    else if (mode === 'reset') toMode('login');
    else a.emailBack();
  };
  const onKey = useRef<() => boolean>(() => false);
  // Under a sheet, or with a request out, the store answers the key (:986, :987).
  onKey.current = () => { if (busy || sheetOpen) return false; goBack(); return true; };
  useEffect(() => { const sub = BackHandler.addEventListener('hardwareBackPress', () => onKey.current()); return () => sub.remove(); }, []);

  const title: StrKey = step === 'code' ? (mode === 'reset' ? 'e.code.resetTitle' : 'e.code.title')
    : step === 'newpw' ? 'e.newpw.title'
      : mode === 'login' ? (entry.relog ? 'e.relog.title' : 'e.login.title') : mode === 'signup' ? 'e.signup.title' : 'e.reset.title';

  // The password eye (EYE, L448): a 48 box with the drawn eye, struck while the password shows.
  const eye = (
    <Pressable48 testID="pw-toggle" onPress={() => setShow(!show)} accessibilityLabel={tr(show ? 'e.pw.hide' : 'e.pw.show')} scaleOnPress={false}>
      <Glyph name={show ? 'eyeOff' : 'eye'} sizeDp={22} color={rgba(c.text2)} />
    </Pressable48>
  );

  // One error, one place: a field's own refusal is its hint; everything else is a glass note above the form.
  const serverMail = !!err && MAIL_KEYS.includes(err.key);
  const serverPw = !!err && PW_KEYS.includes(err.key);
  const mailBad = bad.mail || serverMail;
  const pwBad = bad.pw || serverPw;
  const codeBad = err?.key === 'e.code.wrong';
  // The cursor goes to the field that was refused, once the call is over and it can be typed in (prototype :747, :755).
  const answer = (on: boolean) => (on && !busy ? err : null);
  const mailFocus = bad.mail && !busy ? bad.at : answer(serverMail);
  const pwFocus = bad.pw && !bad.mail && !busy ? bad.at : answer(serverPw);
  const mailHint = bad.mail ? tr('e.err.mail') : serverMail && err ? text(err) : undefined;
  const pwHintBad = bad.pw ? tr('e.err.short') : serverPw && err ? text(err) : undefined;
  const note = err && !mailBad && !pwBad ? <GlassNote role="alert" testID="email-error" text={text(err)} /> : null;
  const retry = err?.key === 'e.err.server';
  const unjudged = retry || err?.key === 'e.err.offline' || err?.key === 'e.err.limit';
  const cta = (label: StrKey, busyLabel: StrKey, onPress: () => void) => (busy
    ? <BusyCta text={`${tr(busyLabel)}…`} />
    : <PrimaryButton label={tr(retry ? 'e.retry' : label)} onPress={onPress} />);
  const deadLabel: StrKey | null = err?.key === 'e.code.expired' ? 'e.code.deadExpired' : err?.key === 'e.code.stale' ? 'e.code.deadStale' : err?.key === 'e.code.locked' ? 'e.code.deadLocked' : null;
  const body = (k: StrKey) => <Txt v="label" tone={2} style={{ lineHeight: 14 * 1.55 }}>{tr(k)}</Txt>;

  return (
    <EntryFrame testID="email">
      <ScreenColumn>
        {/* .efade>*: the content is held 450 ms and fades in over 350 (:102); a step or a mode of the form begins it again. */}
        <LateFade key={`${mode}-${step}`} style={FORM_COLUMN}>
        <BackBar label={tr('common.back')} onPress={goBack} />
        <Txt v="voiceM" style={{ marginTop: space.s20 }} testID="email-title">{tr(title)}</Txt>

        {step === 'form' ? (
          <>
            {mode === 'login' && entry.relog ? body('e.relog.sub') : null}
            {mode === 'signup' ? body('e.signup.sub') : null}
            {mode === 'reset' ? body('e.reset.sub') : null}
            {note}
            <EntryField label={tr('e.email')} value={email} onChangeText={setEmail} keyboard="email-address" editable={!entry.lockEmail} testID="email-field" autofill="email"
              focusFor={mailFocus} error={mailBad} hint={mailHint} />
            {mode !== 'reset' ? (
              <EntryField label={tr('e.password')} value={pw} onChangeText={setPw} secure={!show} testID="pw-field" autofill={mode === 'signup' ? 'new-password' : 'current-password'} trailing={eye}
                focusFor={pwFocus} error={pwBad} hint={pwHintBad ?? (mode === 'signup' ? tr('e.pw.hint') : undefined)} />
            ) : null}
            {mode === 'login' ? <QuietButton underline testID="forgot" label={tr('e.forgot')} onPress={() => toMode('reset')} style={LINK_START} /> : null}
            {mode === 'signup' ? <Txt v="caption" tone={2}>{tr('e.signup.note')}</Txt> : null}
            {cta(mode === 'login' ? 'e.login.go' : mode === 'signup' ? 'e.signup.go' : 'e.reset.send', mode === 'login' ? 'e.login.busy' : mode === 'signup' ? 'e.signup.busy' : 'e.reset.busy', () => { void submitForm(); })}
            {mode === 'login' ? <QuietButton underline testID="to-signup" label={tr('e.toSignup')} onPress={() => toMode('signup')} style={LINK_CENTER} /> : null}
            {mode === 'signup' ? <QuietButton underline testID="to-login" label={tr('e.toLogin')} onPress={() => toMode('login')} style={LINK_CENTER} /> : null}
          </>
        ) : null}

        {step === 'code' ? (
          <>
            <Txt v="label" tone={2} testID="code-sent" style={{ lineHeight: 14 * 1.55 }}>
              {tr(unverified ? 'e.sent.unverified' : mode === 'reset' ? 'e.sent.reset' : 'e.sent.signup', { email: isolated(email.trim()) })}
            </Txt>
            {note}
            <EntryField label={tr('e.code.label')} labelOverride={deadLabel ? tr(deadLabel) : tr('e.code.field')} value={code} onChangeText={onCode} keyboard="number-pad" maxLength={6}
              testID="code-field" code editable={!busy && !lockedCode} focusFor={answer(codeBad)} error={codeBad} />
            {busy ? <Txt v="label" tone={2} live style={{ textAlign: 'center' }}>{tr('e.code.checking')}…</Txt> : null}
            {!busy && unjudged && code.length === CODE_LENGTH ? <PrimaryButton label={tr('e.code.check')} onPress={() => { void submitCode(code); }} /> : null}
            {entry.restored && !err ? <GlassNote testID="email-restored" text={entry.restored.minutesLeft === 1 ? tr('e.restore1') : tr('e.restore', { m: entry.restored.minutesLeft })} /> : null}
            {mailApp ? <QuietButton underline testID="mailapp" label={tr('e.mailapp')} onPress={() => { void openMailApp().then((ok) => { if (!ok) setMailApp(false); }); }} style={LINK_START} /> : null}
            <Txt v="caption" tone={2} style={{ lineHeight: 12 * 1.45 }}>{tr('e.code.paste')}</Txt>
            <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', columnGap: space.s20 }}>
              {err?.key === 'e.err.sends' ? null : wait > 0 && !lockedCode
                ? <Txt v="label" tone={3} testID="resend-wait" style={{ lineHeight: PEBBLE.layout.touchTargetMin }}>{tr('e.resend.wait', { n: wait })}</Txt>
                : <QuietButton underline testID="resend" label={tr('e.resend')} onPress={() => { void resend(); }} style={LINK_CENTER} />}
              {entry.lockEmail ? null : <QuietButton underline testID="fix-mail" label={tr('e.fixMail')} onPress={() => { a.emailForget(); setStep('form'); setCode(''); setErr(null); }} style={LINK_CENTER} />}
            </View>
          </>
        ) : null}

        {step === 'newpw' ? (
          <>
            {note}
            <EntryField label={tr('e.newpw.title')} value={newPw} onChangeText={setNewPw} secure={!show} testID="newpw-field" autofill="new-password" trailing={eye}
              focusFor={answer(pwBad)} error={pwBad} hint={pwBad && err ? text(err) : tr('e.pw.hint')} />
            {body('e.newpw.sub')}
            {cta('e.newpw.save', 'e.newpw.busy', () => { void savePw(); })}
          </>
        ) : null}
        </LateFade>
      </ScreenColumn>
    </EntryFrame>
  );
}

