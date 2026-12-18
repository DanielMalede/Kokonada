// P11 email accounts (V.email), behind EMAIL_ACCOUNTS_ENABLED: sign-up, sign-in, reset and the 6-digit code step.
// The form lives in this screen's memory. The signup password is handed to the store, which keeps it in memory only
// until the code is verified (signupSecret.ts, BE-494); it is never a route parameter, and it is dropped here on
// back and on unmount. The code is checked on its own after the sixth digit. Errors come from the server's `code`
// only (http.md): a wrong email or password is one generic line, and an unknown address looks like a known one.
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Pebble } from '../../../app/ui/Pebble';
import { GlassButton, PrimaryButton, QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';
import { Field } from '../../../app/ui/forms';
import { space } from '../../../app/theme/pebble';
import type { StrKey } from '../../../i18n/v3/t';
import type { EmailMode, EmailResult } from '../../../state/v3/accountSlice';

type Step = 'form' | 'code' | 'newpw';
type Err = { key: StrKey; vars?: Record<string, string | number> } | null;

const MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const RESEND_WAIT_S = 30;

function errOf(r: Extract<EmailResult, { ok: false }>, where: 'form' | 'code'): Err {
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
    default: return { key: where === 'code' ? 'e.code.stale' : 'e.err.server' };
  }
}

export function EmailScreen() {
  const tr = useT();
  const a = useActions();
  const entry = useApp((s) => s.emailEntry);
  const online = useApp((s) => s.online);
  const [mode, setMode] = useState<EmailMode>(entry.mode);
  const [step, setStep] = useState<Step>(entry.step);
  const [email, setEmail] = useState(entry.lockEmail ?? '');
  const [pw, setPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [code, setCode] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Err>(null);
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
  const toMode = (m: EmailMode) => { a.emailForget(); setMode(m); setStep('form'); setErr(null); setCode(''); setUnverified(false); };
  const lockedCode = err?.key === 'e.code.locked' || err?.key === 'e.code.expired' || err?.key === 'e.code.stale';
  const finish = (r: EmailResult, where: 'form' | 'code') => { if (!r.ok) setErr(errOf(r, where)); };
  const withBusy = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setErr(null);
    try { await fn(); } finally { if (alive.current) setBusy(false); }
  };

  const submitForm = () => withBusy(async () => {
    if (!MAIL.test(email.trim())) { setErr({ key: 'e.err.mail' }); return; }
    if (mode === 'login') {
      const r = await a.emailLogin(email.trim(), pw);
      if (!r.ok && r.code === 'UNVERIFIED') { setUnverified(true); setStep('code'); setWait(RESEND_WAIT_S); return; }
      finish(r, 'form');
    } else if (mode === 'signup') {
      if (pw.length < 10) { setErr({ key: 'e.err.short' }); return; }
      const r = await a.emailSignup(email.trim(), pw);
      if (r.ok) { setStep('code'); setWait(RESEND_WAIT_S); } else finish(r, 'form');
    } else {
      const r = await a.resetRequest(email.trim());
      if (r.ok) { setStep('code'); setWait(RESEND_WAIT_S); } else finish(r, 'form');
    }
  });

  const submitCode = (value: string) => withBusy(async () => {
    const r = mode === 'reset' ? await a.resetVerify(email.trim(), value) : await a.emailVerify(email.trim(), value);
    if (r.ok) { if (mode === 'reset') setStep('newpw'); } else { finish(r, 'code'); setCode(''); }
  });

  const onCode = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    if (digits.length === 6 && !lockedCode) void submitCode(digits);
  };

  const resend = () => withBusy(async () => {
    const r = await a.emailResend(email.trim(), mode === 'reset' ? 'reset' : 'signup');
    if (r.ok) { setWait(RESEND_WAIT_S); setCode(''); } else finish(r, 'form');
  });

  const savePw = () => withBusy(async () => {
    if (newPw.length < 10) { setErr({ key: 'e.err.short' }); return; }
    const r = await a.resetConfirm(newPw);
    if (r.ok) { setNewPw(''); setPw(''); setMode('login'); setStep('form'); } else finish(r, 'form');
  });

  const pwToggle = (
    <QuietButton label={tr(show ? 'e.pw.hide' : 'e.pw.show')} onPress={() => setShow(!show)} testID="pw-toggle" />
  );
  const title: StrKey = step === 'code' ? (mode === 'reset' ? 'e.code.resetTitle' : 'e.code.title')
    : step === 'newpw' ? 'e.newpw.title'
      : mode === 'login' ? (entry.relog ? 'e.relog.title' : 'e.login.title') : mode === 'signup' ? 'e.signup.title' : 'e.reset.title';

  return (
    <ScreenFrame testID="email">
      <View style={{ alignItems: 'flex-start' }}>
        <QuietButton label={tr('common.back')} onPress={() => { if (step === 'code') { a.emailForget(); setStep('form'); setCode(''); setErr(null); } else a.emailBack(); }} />
      </View>
      {!online ? <Txt v="label" live testID="entry-offline">{tr('banner.entryOffline')}</Txt> : null}
      <Pebble face={{ kind: 'empty' }} size={44} legal />
      <Txt v="voiceM">{tr(title)}</Txt>

      {step === 'form' ? (
        <>
          {mode === 'login' && entry.relog ? <Txt v="body" tone={2}>{tr('e.relog.sub')}</Txt> : null}
          {mode === 'signup' ? <><Txt v="body" tone={2}>{tr('e.signup.sub')}</Txt><Txt v="caption" tone={2}>{tr('e.signup.note')}</Txt></> : null}
          {mode === 'reset' ? <Txt v="body" tone={2}>{tr('e.reset.sub')}</Txt> : null}
          <Field label={tr('e.email')} value={email} onChangeText={setEmail} keyboard="email-address" editable={!entry.lockEmail} testID="email-field" />
          {mode !== 'reset' ? (
            <>
              <Field label={tr('e.password')} value={pw} onChangeText={setPw} secure={!show} testID="pw-field" hint={mode === 'signup' ? tr('e.pw.hint') : undefined} />
              {pwToggle}
            </>
          ) : null}
          {err ? <Txt v="label" live testID="email-error">{text(err)}</Txt> : null}
          {mode === 'login' ? (
            <>
              <PrimaryButton label={tr(busy ? 'e.login.busy' : 'e.login.go')} busy={busy} onPress={() => { void submitForm(); }} />
              <QuietButton label={tr('e.forgot')} onPress={() => toMode('reset')} />
              <QuietButton label={tr('e.toSignup')} onPress={() => toMode('signup')} />
            </>
          ) : null}
          {mode === 'signup' ? (
            <>
              <PrimaryButton label={tr(busy ? 'e.signup.busy' : 'e.signup.go')} busy={busy} onPress={() => { void submitForm(); }} />
              <QuietButton label={tr('e.toLogin')} onPress={() => toMode('login')} />
            </>
          ) : null}
          {mode === 'reset' ? (
            <>
              <PrimaryButton label={tr(busy ? 'e.reset.busy' : 'e.reset.send')} busy={busy} onPress={() => { void submitForm(); }} />
              <QuietButton label={tr('e.toLogin')} onPress={() => toMode('login')} />
            </>
          ) : null}
        </>
      ) : null}

      {step === 'code' ? (
        <>
          <Txt v="body" tone={2} testID="code-sent">
            {tr(unverified ? 'e.sent.unverified' : mode === 'reset' ? 'e.sent.reset' : 'e.sent.signup', { email: email.trim() })}
          </Txt>
          <Field label={tr('e.code.label')} value={code} onChangeText={onCode} keyboard="number-pad" maxLength={6} testID="code-field"
            editable={!busy && !lockedCode} hint={busy ? tr('e.code.checking') : tr('e.code.paste')} />
          {err ? <Txt v="label" live testID="email-error">{text(err)}</Txt> : null}
          <View style={{ gap: space.s8 }}>
            {wait > 0 && !lockedCode
              ? <Txt v="caption" tone={2} testID="resend-wait">{tr('e.resend.wait', { s: wait })}</Txt>
              : <GlassButton label={tr('e.resend')} onPress={() => { void resend(); }} />}
            <QuietButton label={tr('e.fixMail')} onPress={() => { a.emailForget(); setStep('form'); setCode(''); setErr(null); }} />
          </View>
        </>
      ) : null}

      {step === 'newpw' ? (
        <>
          <Txt v="body" tone={2}>{tr('e.newpw.sub')}</Txt>
          <Field label={tr('e.newpw.title')} value={newPw} onChangeText={setNewPw} secure={!show} hint={tr('e.pw.hint')} testID="newpw-field" />
          {pwToggle}
          {err ? <Txt v="label" live testID="email-error">{text(err)}</Txt> : null}
          <PrimaryButton label={tr(busy ? 'e.newpw.busy' : 'e.newpw.save')} busy={busy} onPress={() => { void savePw(); }} />
        </>
      ) : null}
    </ScreenFrame>
  );
}
