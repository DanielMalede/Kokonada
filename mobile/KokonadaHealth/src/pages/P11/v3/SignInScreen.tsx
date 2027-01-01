// P11 sign-in (prototype V.signin, L466). Google is the tester path; the email buttons are drawn only when the account port says
// email accounts are on (EMAIL_ACCOUNTS_ENABLED, off). The terms box comes before either. A cancel is not an error.
// Layout from he-dark/signin.json: the pebble at its scene (195, 282, r 82) with the wordmark (Bellefair 40) and the line
// under it from y 356; every action in one column at the bottom (36 up, 26 from each edge, 12 apart): the terms line (a 24 box in
// a 48 target, 14 px words and the underlined link), Google's official button image (its own size, dark by night, light by day), the two email
// glass buttons side by side (50 high), the privacy link. Errors and nags sit above the terms line, as glass notes and a 12 px line.
// The Google button is Google's official image (app/ui/GoogleButton), never redrawn (orchestrator ruling 6, 2026-12-23).
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GoogleButton } from '../../../app/ui/GoogleButton';
import { GlassButton, Txt, useUi } from '../../../app/ui/primitives';
import { rgba, space } from '../../../app/theme/pebble';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import type { StrKey } from '../../../i18n/v3/t';
import type { GoogleResult } from '../../../state/v3/accountSlice';
import { QuietButton } from '../../../design/pg/components/Buttons';
import { CheckBox, EntryFrame, GlassNote, LINK_CENTER, Wordmark, useProtoY } from '../../P12/v3/entryKit';
import { M } from '../../P12/v3/entryMetrics';
import { entryDraft, useDraftEnds } from '../../P12/v3/entryDraft';
import { useOwedGoesAlone, useWithdrawRefused } from '../../P12/v3/entryState';

const ERR: Partial<Record<GoogleResult, StrKey>> = {
  cancelled: 'si.err.cancel', noAccount: 'si.err.noAccount', playServices: 'si.err.playServices', network: 'si.err.offline',
  emailHasPassword: 'si.err.same', termsOutdated: 'si.err.terms', rateLimited: 'si.err.wait',
};

export function SignInScreen() {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  const minor = useApp((s) => s.minor);
  const emailOn = useApp((s) => s.emailAccounts);
  const refused = useWithdrawRefused();
  const goesAlone = useOwedGoesAlone();
  useDraftEnds();
  // The tick outlives a read of the terms (D-9): kept above the screen, in memory only.
  const [terms, setTerms] = useState(() => entryDraft.read().terms);
  useEffect(() => { entryDraft.write({ terms }); }, [terms]);
  const [nag, setNag] = useState<StrKey | null>(null);
  const [err, setErr] = useState<StrKey | null>(null);
  const [busy, setBusy] = useState(false);
  const y = useProtoY();

  // One Google sign-in at a time (UI-987): a second tap inside the frame before "busy" drew opened a second account picker,
  // and a sign-in that threw left the button spinning with nothing said.
  const inFlight = useRef(false);
  const google = async () => {
    if (inFlight.current) return;
    setErr(null);
    if (!terms) { setNag('si.terms.nagLogin'); return; }
    setNag(null);
    inFlight.current = true;
    setBusy(true);
    const r = await a.signInGoogle(true).catch((): GoogleResult => 'unknown');
    inFlight.current = false;
    setBusy(false);
    if (r === 'ok') entryDraft.clear(); // MB-830: the app is on the account's own store by now, so `useDraftEnds` of this one never hears of it
    else setErr(ERR[r] ?? 'si.err.generic');
  };
  const email = (mode: 'signup' | 'login') => {
    if (a.emailGo(mode, terms) === 'terms') setNag(mode === 'signup' ? 'si.terms.nagSignup' : 'si.terms.nagLogin');
  };
  const toggleTerms = (v: boolean) => { setTerms(v); if (v) setNag(null); };

  return (
    <EntryFrame testID="signin" footerBottom={36} footerInset={26}
      footer={(
        <View testID="signin-actions" style={{ gap: space.s12 }}>
          {refused ? <GlassNote testID="signin-wd-note" text={tr('vault.c.pendingLogin')} /> : goesAlone ? <GlassNote testID="signin-prev-note" text={tr('si.prevWaits')} /> : null}
          {err ? <GlassNote role="alert" testID="signin-error" text={tr(err)} /> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: 48 }}>
            <Pressable48 testID="terms-box" accessibilityRole="checkbox" accessibilityLabel={tr('si.terms.check')} accessibilityState={{ checked: terms }}
              onPress={() => toggleTerms(!terms)} scaleOnPress={false} style={{ marginStart: -space.s12 }}>
              <CheckBox checked={terms} color={rgba(c.text2)} />
            </Pressable48>
            <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
              <Txt v="label" style={{ lineHeight: 14 * 1.4 }}>{tr('si.terms.pre')} </Txt>
              <Pressable48 testID="terms-link" onPress={() => a.openDoc('terms')} accessibilityLabel={tr('si.terms.link')} scaleOnPress={false}>
                <Txt v="label" style={{ textDecorationLine: 'underline' }}>{tr('si.terms.link')}</Txt>
              </Pressable48>
            </View>
          </View>
          {nag ? <Txt v="caption" tone={2} live="assertive" alert testID="terms-nag" style={{ marginTop: -space.s8 }}>{tr(nag)}</Txt> : null}
          {minor ? <Txt v="caption" tone={2} style={{ textAlign: 'center' }}>{tr('si.terms.parent')}</Txt> : null}
          <GoogleButton hint={tr('si.google')} busy={busy} onPress={() => { void google(); }} />
          {busy ? <Txt v="caption" tone={2} live style={{ textAlign: 'center' }}>{tr('si.google.busy')}…</Txt> : null}
          {emailOn ? (
            <View testID="signin-email-row" style={{ flexDirection: 'row', gap: M.pair }}>
              <GlassButton testID="glass" label={tr('si.email.signup')} onPress={() => email('signup')} compact style={{ flex: 1, minHeight: 50 }} />
              <GlassButton testID="glass" label={tr('si.email.login')} onPress={() => email('login')} compact style={{ flex: 1, minHeight: 50 }} />
            </View>
          ) : null}
          <QuietButton underline testID="signin-privacy" label={tr('si.privacy')} onPress={() => a.openDoc('privacy')} style={LINK_CENTER} />
        </View>
      )}>
      <View testID="signin-wordmark" style={{ marginTop: y(M.signinY) }}>
        <Wordmark text={tr('splash.wordmark')} line={tr('si.tagline')} lineMarginTop={0} />
      </View>
    </EntryFrame>
  );
}
