// P9 "נתוני בריאות וחשבון" (V.vault, prototype.html line 600): the health-data consent, the signed-in phone, what is kept
// and for how long, the person's rights, and the account's exits (export, deletion, sign-out). A legal surface: neutral
// pebble, and always FLAG_SECURE while shown (native.md N-03). The consent itself is given and withdrawn on the consent
// screen, which owns the withdrawal dialog (R-04). Layout only here: glass cards and rows, the two-column "what is kept"
// table, the deletion note and its outlined button at the end. Not one word of the consent, withdrawal, deletion or
// retention copy changed. Round 3 adds what the prototype has between the consent and the phone card: the Health Connect row,
// the strap row, the age-consent card and its withdrawal dialog, and the phone before this one (when the store has it).
// Not built (reason a): the Garmin row, closed by the owner.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { PGText } from '../../../design/pg/components/PGText';
import { Secure } from '../../../native';
import type { StrKey } from '../../../i18n/v3/t';
import { space } from '../../../app/theme/pebble';
import { Card, CardTitle, GlassCta, Group, LinkButton, OutlineCta, PageScroll, PairRow, Para, Row, StatusChip, Tile, TileRow } from './kit';
import { AgeWithdrawDialog } from './AgeWithdraw';
import { usePreviousPhone, useStrapTrouble } from './stateBridge';
import { BackBar, Glyph } from '../../../app/ui/primitives';

/** The days since an instant, said the way the prototype does ("לפני 3 ימים"). */
const daysSince = (iso: string, nowMs: number) => Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 86_400_000));

const KEPT: Array<[StrKey, StrKey]> = [
  ['vault.k.moments', 'vault.k.momentsFor'], ['vault.k.words', 'vault.k.wordsFor'], ['vault.k.body', 'vault.k.bodyFor'],
  ['vault.k.hr', 'vault.k.hrFor'], ['vault.k.tracks', 'vault.k.tracksFor'],
];

export function VaultScreen() {
  const tr = useT();
  const a = useActions();
  const { grantId, withdrawPending, session, minor, wdHeld, lang, hcGrant, strapName } = useApp(useShallow((s) => ({
    grantId: s.grantId, withdrawPending: s.withdrawPending, session: s.session, minor: s.minor, wdHeld: s.wdHeld, lang: s.lang,
    hcGrant: s.device.hcGrant, strapName: s.device.strap.name,
  })));
  const prev = usePreviousPhone();
  const trouble = useStrapTrouble();
  const [ageOpen, setAgeOpen] = useState(false);
  useEffect(() => { Secure.setSecure(true); return () => Secure.setSecure(false); }, []);

  const state: 'active' | 'device' | 'none' = grantId ? 'active' : withdrawPending ? 'device' : 'none';
  const newPhone = a.isNewPhone();
  const when = (iso: string) => new Date(iso).toLocaleString(lang === 'he' ? 'he-IL' : 'en-GB');
  const until = session?.newPhoneUntil ? when(session.newPhoneUntil) : '';
  const held = wdHeld ? when(wdHeld.deleteAt) : '';
  const hcSub: StrKey = withdrawPending ? 'vault.hc.pending' : hcGrant === 'all' ? 'vault.hc.granted' : hcGrant === 'partial' ? 'connect.hc.partial' : grantId ? 'vault.hc.noPerms' : 'vault.hc.separate';
  const strapSub: StrKey = withdrawPending ? 'vault.strap.off' : trouble === 'lost' ? 'vault.strap.lost' : trouble === 'noBluetooth' ? 'vault.strap.noBt' : strapName ? 'vault.strap.on' : 'vault.strap.notOn';
  const ago = (iso: string) => { const n = daysSince(iso, Date.now()); return n === 0 ? tr('vault.phone.ago0') : n === 1 ? tr('vault.phone.ago1') : tr('vault.phone.agoN', { n }); };

  return (
    <View testID="vault-frame" style={{ flex: 1 }}>
    <PageScroll testID="vault" covered={ageOpen}>
      <BackBar label={tr('nav.you')} onPress={() => a.back()} />
      <PGText step="voice.m" style={{ textAlign: 'left' }} accessibilityRole="header">{tr('vault.title')}</PGText>

      {wdHeld ? (
        <Card testID="vault-wdheld">
          <CardTitle>{tr('vault.wdh.title')}</CardTitle>
          <Para>{tr('vault.wdh.body', { at: when(wdHeld.at), model: wdHeld.model, del: held })}</Para>
          <GlassCta label={tr('vault.wdh.keep')} onPress={() => a.keepHeldData()} />
          <GlassCta label={tr('vault.wdh.now')} onPress={() => a.openSheet({ kind: 'wdheldel' })} />
        </Card>
      ) : null}

      <Card testID="vault-consent" gap={space.s8 + space.s2}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.s8 }}>
          <View style={{ flex: 1 }}><CardTitle>{tr('vault.consent')}</CardTitle></View>
          <StatusChip testID="vault-consent-state" dot={state === 'active'} text={tr(state === 'active' ? 'vault.c.active' : state === 'device' ? 'vault.c.withdrawnDevice' : 'vault.c.none')} />
        </View>
        {state === 'device' ? <Para live>{tr('vault.c.pending')}</Para> : null}
        {state === 'device' ? <GlassCta label={tr('vault.c.retry')} onPress={() => { void a.withdrawConsent(); }} /> : null}
        <Para>{tr(state === 'active' ? 'vault.c.immediate' : 'vault.c.anytime')}</Para>
        <GlassCta label={tr(state === 'active' ? 'vault.c.withdraw' : 'vault.c.give')} onPress={() => a.go('consent')} />
        <LinkButton label={tr('doc.what')} onPress={() => a.openDoc('what')} />
      </Card>

      <TileRow testID="vault-hc">
        <Row title="Health Connect" sub={tr(hcSub)} lead={<Tile top={tr('you.logo')} bottom="HC" />} />
      </TileRow>
      <TileRow testID="vault-strap">
        <Row title={tr('connect.strap')} sub={tr(strapSub)} lead={<Tile solid><Glyph name="strap" sizeDp={18} testID="pulse-glyph" /></Tile>} minHeight={64} chevron onPress={() => a.go('you')} testID="vault-strap-row" />
      </TileRow>

      {session ? (
        <Card testID="vault-age" gap={space.s8}>
          <CardTitle>{tr('vault.age.title')}</CardTitle>
          <Para line={1.5}>{tr(minor ? 'vault.age.bodyMinor' : 'vault.age.body')}</Para>
          <GlassCta testID="vault-age-withdraw" label={tr('vault.age.withdraw')} onPress={() => setAgeOpen(true)} />
        </Card>
      ) : null}

      {session ? (
        <Card testID="vault-phone" gap={space.s8}>
          <CardTitle>{tr('vault.phone')}</CardTitle>
          <Para size={12} line={1.45}>{tr('vault.phone.sub')}</Para>
          <PairRow label={tr('vault.phone.this')} sub={tr(session.kind === 'email' ? 'vault.kind.email' : 'vault.kind.google')} value={tr('vault.phone.now')} />
          {prev ? <PairRow testID="vault-prev-phone" label={tr('vault.phone.prev', { model: prev.model })} sub={tr('vault.phone.prevHow')} value={ago(prev.leftAt)} /> : null}
          <Para size={12} line={1.45}>{tr('vault.phone.mail')}</Para>
          <PairRow label={session.email} />
          {newPhone ? <Para size={12} line={1.5} testID="vault-newphone">{tr(session.kind === 'email' ? 'vault.newPhone.email' : 'vault.newPhone.google', { until })}</Para> : null}
          <LinkButton label={tr('vault.notMe')} onPress={() => a.openSheet({ kind: 'notme' })} />
        </Card>
      ) : null}

      <Group testID="group-rights">
        <Row title={tr('vault.rights')} sub={tr('vault.rights.sub')} chevron onPress={() => a.openSheet({ kind: 'rights' })} />
        <Row title={tr('vault.export')} chevron onPress={() => a.openSheet({ kind: 'exp' })} />
        <Row title={tr('vault.logout')} chevron onPress={() => a.openSheet({ kind: 'logout' })} />
      </Group>

      <Card testID="vault-kept" gap={space.s8}>
        <CardTitle>{tr('vault.kept')}</CardTitle>
        {KEPT.map(([k, f]) => <PairRow key={k} label={tr(k)} value={tr(f)} />)}
        <PairRow label={tr('vault.k.tuning')} value={tr(minor ? 'vault.k.tuningMinor' : 'vault.k.tuningFor')} />
        <PairRow label={tr('vault.k.baseline')} value={tr('vault.k.baselineFor')} />
        {minor ? <PairRow label={tr('vault.k.turn18')} value={tr('vault.k.turn18For')} /> : null}
        <Para line={1.55}>{tr('vault.encrypted')}</Para>
      </Card>

      <View style={{ paddingTop: space.s20, gap: space.s12 - space.s2 }}>
        <Para tone={3} size={12} style={{ textAlign: 'center' }}>{tr('vault.deleteNote')}</Para>
        <OutlineCta testID="vault-delete" label={tr('vault.delete')} onPress={() => a.openSheet({ kind: 'del' })} />
      </View>
    </PageScroll>
    {ageOpen ? <AgeWithdrawDialog onClose={() => setAgeOpen(false)} /> : null}
    </View>
  );
}
