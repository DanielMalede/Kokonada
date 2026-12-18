// P9 "נתוני בריאות וחשבון" (V.vault): the health-data consent, the signed-in phone, what is kept and for how long, the
// person's rights, and the account's exits (export, deletion, sign-out). A legal surface: neutral pebble, and always
// FLAG_SECURE while shown (native.md N-03). The consent itself is given and withdrawn on the consent screen, which
// owns the withdrawal dialog (R-04).
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';
import { ListRow } from '../../../app/ui/forms';
import { Pebble } from '../../../app/ui/Pebble';
import { Secure } from '../../../native';
import { isNewPhone } from '../../../state/v3/accountSlice';
import type { StrKey } from '../../../i18n/v3/t';
import { space } from '../../../app/theme/pebble';

const KEPT: Array<[StrKey, StrKey]> = [
  ['vault.k.moments', 'vault.k.momentsFor'], ['vault.k.words', 'vault.k.wordsFor'], ['vault.k.body', 'vault.k.bodyFor'],
  ['vault.k.hr', 'vault.k.hrFor'], ['vault.k.tracks', 'vault.k.tracksFor'],
];

export function VaultScreen() {
  const tr = useT();
  const a = useActions();
  const { grantId, withdrawPending, session, minor, wdHeld, lang } = useApp(useShallow((s) => ({
    grantId: s.grantId, withdrawPending: s.withdrawPending, session: s.session, minor: s.minor, wdHeld: s.wdHeld, lang: s.lang,
  })));
  useEffect(() => { Secure.setSecure(true); return () => Secure.setSecure(false); }, []);

  const state: 'active' | 'device' | 'none' = grantId ? 'active' : withdrawPending ? 'device' : 'none';
  const newPhone = isNewPhone(session, Date.now());
  const until = session?.newPhoneUntil ? new Date(session.newPhoneUntil).toLocaleString(lang === 'he' ? 'he-IL' : 'en-GB') : '';
  const held = wdHeld ? new Date(wdHeld.deleteAt).toLocaleString(lang === 'he' ? 'he-IL' : 'en-GB') : '';

  return (
    <ScreenFrame testID="vault">
      <View style={{ alignItems: 'flex-start' }}><QuietButton label={tr('common.back')} onPress={() => a.back()} /></View>
      <Pebble face={{ kind: 'empty' }} size={44} legal />
      <Txt v="voiceM">{tr('vault.title')}</Txt>

      <Txt v="title">{tr('vault.consent')}</Txt>
      <Txt v="label" testID="vault-consent-state">{tr(state === 'active' ? 'vault.c.active' : state === 'device' ? 'vault.c.withdrawnDevice' : 'vault.c.none')}</Txt>
      {state === 'device' ? <Txt v="caption" tone={2}>{tr('vault.c.pending')}</Txt> : null}
      {state === 'device' ? <GlassButton label={tr('vault.c.retry')} onPress={() => { void a.withdrawConsent(); }} /> : null}
      <Txt v="caption" tone={2}>{tr(state === 'active' ? 'vault.c.immediate' : 'vault.c.anytime')}</Txt>
      <GlassButton label={tr(state === 'active' ? 'vault.c.withdraw' : 'vault.c.give')} onPress={() => a.go('consent')} />
      <QuietButton label={tr('doc.what')} onPress={() => a.openDoc('what')} />

      {wdHeld ? (
        <View style={{ gap: space.s8 }} testID="vault-wdheld">
          <Txt v="title">{tr('vault.wdh.title')}</Txt>
          <Txt v="body" tone={2}>{tr('vault.wdh.body', { at: new Date(wdHeld.at).toLocaleString(lang === 'he' ? 'he-IL' : 'en-GB'), model: wdHeld.model, del: held })}</Txt>
          <GlassButton label={tr('vault.wdh.keep')} onPress={() => a.keepHeldData()} />
          <GlassButton label={tr('vault.wdh.now')} onPress={() => a.openSheet({ kind: 'wdheldel' })} />
        </View>
      ) : null}

      {session ? (
        <>
          <Txt v="title">{tr('vault.phone')}</Txt>
          <Txt v="caption" tone={2}>{tr('vault.phone.sub')}</Txt>
          <ListRow title={tr('vault.phone.this')} trailing={tr('vault.phone.now')} />
          <Txt v="caption" tone={2}>{tr('vault.phone.mail')}</Txt>
          <ListRow title={tr(session.kind === 'email' ? 'vault.kind.email' : 'vault.kind.google')} sub={session.email} />
          {newPhone ? <Txt v="caption" tone={2} testID="vault-newphone">{tr(session.kind === 'email' ? 'vault.newPhone.email' : 'vault.newPhone.google', { until })}</Txt> : null}
          <GlassButton label={tr('vault.notMe')} onPress={() => a.openSheet({ kind: 'notme' })} />
        </>
      ) : null}

      <Txt v="title">{tr('vault.kept')}</Txt>
      {KEPT.map(([k, f]) => <ListRow key={k} title={tr(k)} trailing={tr(f)} />)}
      <ListRow title={tr('vault.k.tuning')} trailing={tr(minor ? 'vault.k.tuningMinor' : 'vault.k.tuningFor')} />
      <ListRow title={tr('vault.k.baseline')} trailing={tr('vault.k.baselineFor')} />
      {minor ? <ListRow title={tr('vault.k.turn18')} trailing={tr('vault.k.turn18For')} /> : null}
      <Txt v="caption" tone={2}>{tr('vault.encrypted')}</Txt>

      <ListRow title={tr('vault.rights')} sub={tr('vault.rights.sub')} onPress={() => a.openSheet({ kind: 'rights' })} />
      <ListRow title={tr('vault.export')} onPress={() => a.openSheet({ kind: 'exp' })} />
      <Txt v="caption" tone={2}>{tr('vault.deleteNote')}</Txt>
      <GlassButton label={tr('vault.delete')} onPress={() => a.openSheet({ kind: 'del' })} />
      <GlassButton label={tr('vault.logout')} onPress={() => a.openSheet({ kind: 'logout' })} />
    </ScreenFrame>
  );
}
