// P11 sign-in (V.signin). Google is the tester path; the email buttons are drawn only when the account port says
// email accounts are on (EMAIL_ACCOUNTS_ENABLED, off). The terms box comes before either. A cancel is not an error.
// TODO(cutover): in the product the Google button is Google's official asset (CMP-099, src/auth/GoogleSignInButton),
// which needs the v2 theme provider; until the cutover mounts it this is a primary button with the same words.
import React, { useState } from 'react';
import { View } from 'react-native';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Pebble } from '../../../app/ui/Pebble';
import { GlassButton, PrimaryButton, QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';
import { CheckRow } from '../../../app/ui/forms';
import { space } from '../../../app/theme/pebble';
import type { StrKey } from '../../../i18n/v3/t';
import type { GoogleResult } from '../../../state/v3/accountSlice';

const ERR: Partial<Record<GoogleResult, StrKey>> = {
  cancelled: 'si.err.cancel', noAccount: 'si.err.noAccount', playServices: 'si.err.playServices', network: 'si.err.offline',
  emailHasPassword: 'si.err.same', termsOutdated: 'si.err.terms', rateLimited: 'si.err.wait',
};

export function SignInScreen() {
  const tr = useT();
  const a = useActions();
  const online = useApp((s) => s.online);
  const minor = useApp((s) => s.minor);
  const emailOn = useApp((s) => s.emailAccounts);
  const [terms, setTerms] = useState(false);
  const [nag, setNag] = useState<StrKey | null>(null);
  const [err, setErr] = useState<StrKey | null>(null);
  const [busy, setBusy] = useState(false);

  const google = async () => {
    setErr(null);
    if (!terms) { setNag('si.terms.nagLogin'); return; }
    setNag(null);
    setBusy(true);
    const r = await a.signInGoogle(true);
    setBusy(false);
    if (r !== 'ok') setErr(ERR[r] ?? 'si.err.generic');
  };
  const email = (mode: 'signup' | 'login') => {
    if (a.emailGo(mode, terms) === 'terms') setNag(mode === 'signup' ? 'si.terms.nagSignup' : 'si.terms.nagLogin');
  };

  return (
    <ScreenFrame testID="signin">
      {!online ? <Txt v="label" live testID="entry-offline">{tr('banner.entryOffline')}</Txt> : null}
      <Pebble face={{ kind: 'empty' }} size={82} legal />
      <Txt v="voiceM">{tr('si.tagline')}</Txt>
      <CheckRow label={tr('si.terms.check')} checked={terms} onChange={(v) => { setTerms(v); if (v) setNag(null); }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
          <Txt v="label">{tr('si.terms.pre')} </Txt>
          <QuietButton label={tr('si.terms.link')} onPress={() => a.openDoc('terms')} testID="terms-link" />
        </View>
      </CheckRow>
      {minor ? <Txt v="caption" tone={2}>{tr('si.terms.parent')}</Txt> : null}
      {nag ? <Txt v="label" live testID="terms-nag">{tr(nag)}</Txt> : null}
      {err ? <Txt v="label" live testID="signin-error">{tr(err)}</Txt> : null}
      <PrimaryButton label={tr(busy ? 'si.google.busy' : 'si.google')} busy={busy} onPress={() => { void google(); }} />
      {emailOn ? (
        <View style={{ gap: space.s8 }}>
          <GlassButton label={tr('si.email.signup')} onPress={() => email('signup')} />
          <GlassButton label={tr('si.email.login')} onPress={() => email('login')} />
        </View>
      ) : null}
      <QuietButton label={tr('si.privacy')} onPress={() => a.openDoc('privacy')} />
    </ScreenFrame>
  );
}
