// P9 step-up and account changes (SH.stepup, SH.pwchg, SH.emchg, SH.bio). On a phone that signed in less than 24 h
// ago, deleting, exporting, changing the password or the email also needs a code from the account's email (spec r12).
// The step-up sheet is drawn over the sheet it came from (which stays mounted, so nothing typed is lost) and hands
// the verified code back to it. Withdrawing consent and signing out never need a code.
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, Note, PrimaryButton, QuietButton, Sheet, Txt, SheetHead } from '../../../app/ui/primitives';
import { Field } from '../../../app/ui/forms';

import type { StrKey } from '../../../i18n/v3/t';
import type { ConfirmEmailOutcome, EmailChangeOutcome, PasswordOutcome } from '../../../state/v3/accountSlice';
import { useSecureScreen } from '../../../native/secureScreen';
import { space } from '../../../app/theme/pebble';
import { Card } from './kit';
import { useOnce } from './useOnce';
import { maskEmail } from './maskEmail';

const styles = StyleSheet.create({
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s20 - space.s2 },
});

/** The words the prototype puts on the confirm button (SUGO, L1204): what the code is for. The email change is named by none, so it says "confirm". */
const CONFIRM = { delete: 'su.a.delete', export: 'su.a.export', password: 'su.a.password', google_link: 'su.a.google_link', google_unlink: 'su.a.google_unlink' } as const;
const DEAD: readonly StrKey[] = ['su.err.locked', 'su.err.expired', 'su.err.blocked'];

const when = (iso: string | null | undefined, lang: 'he' | 'en') =>
  iso ? new Date(iso).toLocaleString(lang === 'he' ? 'he-IL' : 'en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' }) : '';

export function StepUpSheet() {
  useSecureScreen();
  const tr = useT();
  const a = useActions();
  const { su, session, lang } = useApp(useShallow((s) => ({ su: s.stepUp, session: s.session, lang: s.lang })));
  const [code, setCode] = useState('');
  const [noMail, setNoMail] = useState(false);
  useEffect(() => { setCode(''); }, [su?.sent]);
  // L1204: the dead end takes the typed digits with it; the code that comes next starts from nothing.
  useEffect(() => { if (su?.err && DEAD.includes(su.err.key)) setCode(''); }, [su?.err]);
  if (!su) return null;
  const until = session?.newPhoneUntil ?? null;
  const signedAt = until ? new Date(Date.parse(until) - 24 * 3600_000).toISOString() : null;
  const masked = maskEmail(session?.email);
  const sendNote: StrKey | null = su.sendErr === 'offline' ? 'su.offline' : su.sendErr === 'server' ? 'su.serverDown' : su.sendErr === 'limited' ? 'su.err.sends' : null;
  const noCode = sendNote !== null && !su.sent;
  // L1197-1198: a code that was cancelled, that has expired, or that the action is blocked for is a dead end: its words, no field and no
  // "confirm"; a new code is offered except where the action itself is blocked. A wrong code, or too many sent, keep the field.
  const deadKey = su.err && DEAD.includes(su.err.key) ? su.err.key : null;
  const noField = noCode || deadKey !== null;
  const noMoreCodes = su.err?.key === 'su.err.sends';
  return (
    <Sheet onClose={() => a.cancelStepUp()} testID="stepup-sheet">
      <SheetHead title={tr('su.title')} closeLabel={tr('common.close')} onClose={() => a.cancelStepUp()} />
      <Txt v="body" tone={2}>{tr('su.intro', { at: when(signedAt, lang), action: tr(`su.a.${su.action}` as StrKey) })}</Txt>
      {/* L1201: the sentence ends in a colon, and the address it names is under it, 16/500, always left to right */}
      {masked ? <Txt v="body" medium testID="stepup-email">{`\u2066${masked}\u2069`}</Txt> : null}
      {/* MB-829: a code that was already sent can still be typed and tried again, so its field and "confirm" stay under the note. */}
      {/* L1199-1210: a note at the top when no code can be sent; the field and its hint when one can; the two links in a row; "confirm" and "cancel" as glass buttons */}
      {sendNote ? <Note alert testID="stepup-send-note">{tr(sendNote)}</Note> : null}
      {deadKey ? <Note alert testID="stepup-dead">{tr(deadKey)}</Note> : null}
      {deadKey && deadKey !== 'su.err.blocked' ? <PrimaryButton label={tr('su.resend')} onPress={() => { void a.sendStepUpCode(); }} /> : null}
      {noField ? null : (
        <>
          <Field code description={tr('su.code.hint')} label={tr('su.code')} value={code} onChangeText={setCode}
            hint={su.sent ? tr('su.sent') : undefined} error={su.err ? tr(su.err.key, su.err.vars) : null} testID="stepup-code" />
          <Txt v="caption" tone={2}>{tr('su.code.hint')}</Txt>
        </>
      )}
      <View style={styles.links}>
        {deadKey || noMoreCodes ? null : <QuietButton underline label={tr('su.resend')} onPress={() => { void a.sendStepUpCode(); }} />}
        <QuietButton underline label={tr('su.noMail')} onPress={() => setNoMail(!noMail)} />
      </View>
      {noMail ? (
        <>
          <Card>
            <Txt v="label" tone={2} line={1.55} testID="stepup-nomail">{tr('su.noMail.body', { until: when(until, lang) })} {tr(session?.kind === 'google' ? 'su.noMail.google' : 'su.noMail.email')}</Txt>
          </Card>
          <GlassButton size="cta" label={tr('su.support')} onPress={() => a.openSheet({ kind: 'support' })} />
        </>
      ) : null}
      {noField ? null : <GlassButton size="cta" testID="stepup-ok" label={tr(su.action === 'email' ? 'su.ok' : CONFIRM[su.action])} disabled={code.length !== 6 || su.busy} onPress={() => { void a.verifyStepUp(code); }} />}
      <GlassButton size="cta" label={tr('common.cancel')} onPress={() => a.cancelStepUp()} />
    </Sheet>
  );
}

const pwSaid = (r: PasswordOutcome): StrKey | null =>
  r === 'wrong' ? 'pwchg.err.wrong' : r === 'short' ? 'pwchg.err.short' : r === 'weak' ? 'pwchg.err.weak' : r === 'offline' ? 'pwchg.err.offline' : r === 'locked' ? 'del.pwLocked' : r === 'failed' ? 'e.err.server' : null;

export function PwChgSheet() {
  useSecureScreen();
  const tr = useT();
  const a = useActions();
  const resumed = useApp((s) => s.resumed);
  const mine = useApp((s) => s.session?.email); // the reset is this account's (prototype pwforgot)
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<StrKey | null>(null);
  // One change at a time (UI-988): two taps inside a frame sent the current password twice (two wrong ones lock sooner), and
  // a request that threw left the button busy with nothing said.
  const once = useOnce();
  const go = () => once.run(async () => {
    setBusy(true); setErr(null);
    const r = await a.changePassword(cur, next).catch(() => 'failed' as const);
    setBusy(false);
    setErr(pwSaid(r));
  });
  // MB-777: the answer that came after the mailed code.
  useEffect(() => { if (resumed?.action === 'password') setErr(pwSaid(resumed.outcome as PasswordOutcome)); }, [resumed]);
  // L646-652: the refused field takes the thick edge and says why under it; an answer that belongs to no field is a note at the top.
  const at = err === 'pwchg.err.wrong' || err === 'del.pwLocked' ? 'cur' : err === 'pwchg.err.short' || err === 'pwchg.err.weak' ? 'new' : err ? 'note' : null;
  return (
    <Sheet onClose={() => a.closeSheet()} testID="pwchg-sheet">
      <SheetHead title={tr('pwchg.title')} closeLabel={tr('common.close')} onClose={() => a.closeSheet()} />
      {err && at === 'note' ? <Note alert testID="pwchg-error">{tr(err)}</Note> : null}
      <Field label={tr('pwchg.current')} value={cur} onChangeText={setCur} secure showLabel={tr('pwchg.showCur')} hideLabel={tr('pwchg.hideCur')} testID="pw-current" error={err && at === 'cur' ? tr(err) : null} />
      <Field label={tr('pwchg.new')} value={next} onChangeText={setNext} secure autofill="new-password" showLabel={tr('pwchg.showNew')} hideLabel={tr('pwchg.hideNew')} testID="pw-new" hint={tr('pwchg.hint')} error={err && at === 'new' ? tr(err) : null} />
      <PrimaryButton label={tr(busy ? 'pwchg.busy' : 'pwchg.go')} busy={busy} disabled={!cur || !next} onPress={() => { void go(); }} />
      <QuietButton underline label={tr('pwchg.forgot')} onPress={() => a.openEmail({ mode: 'reset', lockEmail: mine || null })} />
    </Sheet>
  );
}

const emSaid = (r: EmailChangeOutcome): StrKey | null =>
  r === 'wrong' ? 'emchg.err.pw' : r === 'mail' ? 'emchg.err.mail' : r === 'same' ? 'emchg.err.same' : r === 'offline' ? 'emchg.err.offline' : r === 'locked' ? 'del.pwLocked' : r === 'sends' ? 'e.err.sends' : r === 'failed' ? 'e.err.server' : null;

const CODE_SAID: Record<Exclude<ConfirmEmailOutcome, 'ok'>, StrKey> = {
  wrong: 'emchg.err.code', locked: 'e.code.locked', expired: 'e.code.expired', stale: 'e.code.stale',
  offline: 'emchg.err.offline', limit: 'e.err.limit', failed: 'e.err.server',
};
const CODE_FIELD: StrKey[] = ['emchg.err.code', 'e.code.locked', 'e.code.expired', 'e.code.stale'];

export function EmChgSheet() {
  useSecureScreen();
  const tr = useT();
  const a = useActions();
  const resumed = useApp((s) => s.resumed);
  const current = useApp((s) => s.session?.email ?? '');
  const google = useApp((s) => s.session?.googleLinked === true);
  const [cur, setCur] = useState('');
  const [mail, setMail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'form' | 'code'>('form');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<StrKey | null>(null);
  const once = useOnce();
  const sent = () => { setCur(''); setStep('code'); }; // the password did its part
  const send = () => once.run(async () => {
    setBusy(true); setErr(null);
    const r = await a.requestEmailChange(cur, mail.trim()).catch(() => 'failed' as const);
    setBusy(false);
    if (r === 'sent') sent();
    else setErr(emSaid(r));
  });
  // MB-777: the answer that came after the mailed code; "sent" goes on to the code of the new address.
  useEffect(() => {
    if (resumed?.action !== 'email') return;
    if (resumed.outcome === 'sent') sent();
    else setErr(emSaid(resumed.outcome as EmailChangeOutcome));
  }, [resumed]);
  const confirm = () => once.run(async () => {
    setBusy(true); setErr(null);
    const r = await a.confirmEmailChange(code).catch(() => 'failed' as const);
    setBusy(false);
    if (r !== 'ok') setErr(CODE_SAID[r]);
  });
  // L1340-1350: the refused field takes the thick edge and the sentence under it; the rest is a note at the top.
  const at = err === 'emchg.err.pw' || err === 'del.pwLocked' ? 'cur' : err === 'emchg.err.mail' || err === 'emchg.err.same' ? 'mail' : err && CODE_FIELD.includes(err) ? 'code' : err ? 'note' : null;
  return (
    <Sheet onClose={() => a.closeSheet()} testID="emchg-sheet">
      <SheetHead title={tr('emchg.title')} closeLabel={tr('common.close')} onClose={() => a.closeSheet()} />
      {err && at === 'note' ? <Note alert testID="emchg-error">{tr(err)}</Note> : null}
      {step === 'form' ? (
        <>
          <Txt v="caption" tone={2}>{tr('emchg.cur')} {current}</Txt>
          <Field label={tr('emchg.curPw')} value={cur} onChangeText={setCur} secure testID="em-current" error={err && at === 'cur' ? tr(err) : null} />
          <Field label={tr('emchg.new')} value={mail} onChangeText={setMail} keyboard="email-address" autofill="email" testID="em-new" hint={tr('emchg.hint')} error={err && at === 'mail' ? tr(err) : null} />
          {google ? <Txt v="caption" tone={2}>{tr('emchg.google')}</Txt> : null}
          <PrimaryButton label={tr(busy ? 'emchg.sending' : 'emchg.send')} busy={busy} disabled={!cur || !mail} onPress={() => { void send(); }} />
        </>
      ) : (
        <>
          <Txt v="body" tone={2}>{tr('emchg.sent1')} {mail.trim()}{tr('emchg.sent2')}</Txt>
          <Field code label={tr('emchg.code')} value={code} onChangeText={setCode} testID="em-code" error={err && at === 'code' ? tr(err) : null} />
          <PrimaryButton label={tr(busy ? 'emchg.busy' : 'emchg.go')} busy={busy} disabled={code.length !== 6} onPress={() => { void confirm(); }} />
          <QuietButton underline label={tr('emchg.fix')} onPress={() => { setStep('form'); setCode(''); setErr(null); }} />
        </>
      )}
    </Sheet>
  );
}

const BIO: Record<'exp' | 'unlock' | 'lockon' | 'lockoff' | 'del', StrKey> = {
  exp: 'bio.exp', unlock: 'bio.unlock', lockon: 'bio.lockon', lockoff: 'bio.lockoff', del: 'bio.del',
};

/** The phone's own confirmation did not complete: says what it was for and offers another try. The prompt itself is the OS's. */
export function BioSheet({ reason }: { reason: 'exp' | 'unlock' | 'lockon' | 'lockoff' | 'del' }) {
  const tr = useT();
  const a = useActions();
  const [failed, setFailed] = useState(false);
  const once = useOnce();
  const retry = () => once.run(async () => { setFailed(false); const r = await a.confirmDevice(reason).catch(() => 'error' as const); if (r === 'error') setFailed(true); });
  return (
    <Sheet onClose={() => a.closeSheet()} testID="bio-sheet">
      <Txt v="voiceS">{tr(BIO[reason])}</Txt>
      <Txt v="body" tone={2}>{tr('bio.prompt')}</Txt>
      {failed ? <Txt v="label" live="assertive" alert testID="bio-failed">{tr('bio.failed')}</Txt> : null}
      <PrimaryButton label={tr('bio.retry')} busy={once.busy} onPress={() => { void retry(); }} />
      <QuietButton label={tr('bio.cancel')} onPress={() => a.closeSheet()} />
    </Sheet>
  );
}
