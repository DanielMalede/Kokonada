// P9 "נתוני בריאות וחשבון" (V.vault, prototype.html line 600): the health-data consent, the signed-in phone, what is kept
// and for how long, the person's rights, and the account's exits (export, deletion, sign-out). A legal surface: neutral
// pebble, and always FLAG_SECURE while shown (native.md N-03). The consent is given on the consent screen and withdrawn here, in the
// dialog the button opens in place (WithdrawConsent.tsx, R-04). Layout only here: glass cards and rows, the two-column "what is kept"
// table, the deletion note and its outlined button at the end. Not one word of the consent, withdrawal, deletion or
// retention copy changed. Round 3 adds what the prototype has between the consent and the phone card: the Health Connect row,
// the strap row (read from healthCards), the age-consent card and its withdrawal dialog. The phone before this one (L609) comes with
// the account's details (BE-850); with none, or once the server has dropped it, nothing stands in its place.
// Not built (reason a): the Garmin row, closed by the owner.
import React, { useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { PGText } from '../../../design/pg/components/PGText';
import { useSecureScreen } from '../../../native/secureScreen';
import type { StrKey } from '../../../i18n/v3/t';
import { isolated, whenText } from '../../../i18n/v3/format';
import { space } from '../../../app/theme/pebble';
import { Card, CardTitle, GlassCta, Group, LinkButton, Note, OutlineCta, PageScroll, PairRow, Para, Row, StatusChip, Tile, TileRow } from './kit';
import { KEPT_VALUE_WIDTH } from './metrics';
import { WithdrawConsentDialog } from './WithdrawConsent';
import { AgeWithdrawDialog } from './AgeWithdraw';
import { FirstRead } from '../../../app/ui/FirstRead';
import { LoadingTiles } from './LoadingPage';
import { useOnce } from './useOnce';
import { useHealthCardStates } from './stateBridge';
import { phoneAgo } from '../../../state/v3/previousPhone';
import { bodyConsent } from '../../../state/v3/healthCards';
import { BackBar, Glyph } from '../../../app/ui/primitives';

const KEPT: Array<[StrKey, StrKey]> = [
  ['vault.k.moments', 'vault.k.momentsFor'], ['vault.k.words', 'vault.k.wordsFor'], ['vault.k.body', 'vault.k.bodyFor'],
  ['vault.k.hr', 'vault.k.hrFor'], ['vault.k.tracks', 'vault.k.tracksFor'],
];

// The first read of the store not done and nothing of the consent held yet: the lit tiles of the prototype (L919), never offline (UI-1105).
export function VaultScreen() {
  const loading = useApp((s) => !s.ready && s.online && !s.grantId && !s.withdrawPending && !s.wdHeld);
  useSecureScreen();
  return <VaultBody loading={loading} />;
}

// One page from the first frame: the tiles give way to the content inside it, so the page does not enter a second time.
function VaultBody({ loading }: { loading: boolean }) {
  const tr = useT();
  const a = useActions();
  // The withdrawal still owed to the server: one send at a time (UI-986); a second press sent the same grant twice.
  const retry = useOnce();
  const { grantId, tries, since, needsLogin, bgNote, session, minor, wdHeld, lang } = useApp(useShallow((s) => ({
    grantId: s.grantId, withdrawPending: s.withdrawPending, tries: s.withdrawTries, since: s.withdrawSince, needsLogin: s.withdrawNeedsLogin, bgNote: s.bgNote, session: s.session, minor: s.minor, wdHeld: s.wdHeld, lang: s.lang,
  })));
  const { hc, strap } = useHealthCardStates();
  const [ageOpen, setAgeOpen] = useState(false);
  const [wdOpen, setWdOpen] = useState(false);

  // MB-799: the card says what the server last said; until it did, 'unknown' draws no chip and claims nothing.
  const consent = useApp(bodyConsent);
  const state: 'active' | 'device' | 'done' | 'none' | 'unknown' = { granted: 'active', owed: 'device', withdrawn: 'done', none: 'none', unknown: 'unknown' }[consent] as 'active' | 'device' | 'done' | 'none' | 'unknown';
  const newPhone = a.isNewPhone();
  const emailOn = useApp((s) => s.emailAccounts); // W-02: the new-phone note and the mail line speak of a code sent by email: only where mail is sent
  const when = (iso: string) => whenText(iso, lang);
  const until = session?.newPhoneUntil ? when(session.newPhoneUntil) : '';
  const prev = session?.previousPhone;
  const prevDays = prev ? phoneAgo(prev, new Date()) : null;
  const held = wdHeld ? when(wdHeld.deleteAt) : '';
  // Health Connect, by the store's card state: the prototype's four lines (withdrawing, allowed, consent without permissions, neither), and for
  // what the prototype does not draw here the connect screen's own words: partly allowed, access taken away, not installed, needs an update.
  const hcSub: StrKey = hc === 'withdrawing' ? 'vault.hc.pending' : hc === 'connected' ? 'vault.hc.granted' : hc === 'partial' ? 'connect.hc.partial' : hc === 'lost' ? 'connect.hc.gone'
    : hc === 'unsupported' ? 'connect.hc.unsupported' : hc === 'notInstalled' ? 'connect.hc.notInstalled' : hc === 'needsUpdate' ? 'connect.hc.needsUpdate' : grantId ? 'vault.hc.noPerms' : 'vault.hc.separate';
  const strapSub: StrKey = strap === 'withdrawing' ? 'vault.strap.off' : strap === 'lost' ? 'vault.strap.lost' : strap === 'needsPermission' ? 'vault.strap.noBt' : strap === 'connected' ? 'vault.strap.on' : 'vault.strap.notOn';

  return (
    <View testID="vault-frame" style={{ flex: 1 }}>
    <PageScroll testID="vault" covered={ageOpen || wdOpen}>
      <BackBar label={tr('nav.you')} onPress={() => a.back()} />
      <PGText step="voice.m" style={{ textAlign: 'left' }} accessibilityRole="header">{tr('vault.title')}</PGText>
      <FirstRead waiting={loading} skeleton={<LoadingTiles id="vault" />}>

        {bgNote && !grantId ? <Card testID="vault-wd-finished"><Para live line={1.5}>{tr('vault.c.finished', { at: when(bgNote) })}</Para></Card> : null}

        {wdHeld ? (
          <Card testID="vault-wdheld">
            <CardTitle>{tr('vault.wdh.title')}</CardTitle>
            <Para>{tr('vault.wdh.body', { at: when(wdHeld.at), model: isolated(wdHeld.model), del: held })}</Para>
            <GlassCta label={tr('vault.wdh.keep')} onPress={() => a.keepHeldData()} />
            <GlassCta label={tr('vault.wdh.now')} onPress={() => a.openSheet({ kind: 'wdheldel' })} />
          </Card>
        ) : null}

        <Card testID="vault-consent" gap={space.s8 + space.s2}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.s8 }}>
            <View style={{ flex: 1 }}><CardTitle>{tr('vault.consent')}</CardTitle></View>
            {state === 'unknown' ? null : <StatusChip testID="vault-consent-state" dot={state === 'active'} text={tr(state === 'active' ? 'vault.c.active' : state === 'device' ? 'vault.c.withdrawnDevice' : state === 'done' ? 'vault.c.withdrawn' : 'vault.c.none')} />}
          </View>
          {/* L603: it waits for a sign-in; or how many tries since when (the plain line before a second try); L604: its one button. */}
          {state === 'device' ? <Para live>{needsLogin ? tr('vault.c.pendingLogin') : tries > 1 && since ? tr('vault.c.pendingTries', { n: tries, since: when(since) }) : tr('vault.c.pending')}</Para> : null}
          {state === 'device' && needsLogin ? <GlassCta small testID="vault-wd-login" label={tr(session?.kind === 'email' ? 'si.email.login' : 'notme2.google.go')} onPress={() => a.relogin()} /> : null}
          {state === 'device' && !needsLogin ? <GlassCta small testID="vault-wd-retry" label={tr('vault.c.retry')} disabled={retry.busy} onPress={() => { void retry.run(() => a.withdrawConsent()); }} /> : null}
          {/* The withdrawal is asked in place (L604: sheet:withdraw): one press here, one on the dialog's confirm. */}
          {/* While a withdrawal waits for the server the card says only that (prototype L602-604): no "anytime" line, no "give" button; the retry above is the one action. */}
          {state !== 'device' ? <Para>{tr(state === 'active' ? 'vault.c.immediate' : 'vault.c.anytime')}</Para> : null}
          {state !== 'device' ? <GlassCta small testID="vault-consent-cta" label={tr(state === 'active' ? 'vault.c.withdraw' : 'vault.c.give')} onPress={() => { if (state === 'active') setWdOpen(true); else a.go('consent'); }} /> : null}
          {state !== 'device' ? <LinkButton label={tr('doc.what')} onPress={() => a.openDoc('what')} /> : null}
        </Card>

        <TileRow testID="vault-hc">
          <Row testID="vault-hc-row" title="Health Connect" sub={tr(hcSub)} lead={<Tile top={tr('you.logo')} bottom="HC" />} chevron onPress={hc === 'withdrawing' ? undefined : () => { void a.hcLink(); }} />
        </TileRow>
        <TileRow testID="vault-strap">
          <Row title={tr('connect.strap')} sub={tr(strapSub)} lead={<Tile solid><Glyph name="strap" sizeDp={18} testID="pulse-glyph" /></Tile>} minHeight={64} chevron onPress={() => a.go('you')} testID="vault-strap-row" />
        </TileRow>

        {session ? (
          <Card testID="vault-age" gap={space.s8}>
            <CardTitle>{tr('vault.age.title')}</CardTitle>
            <Para line={1.5}>{tr(minor ? 'vault.age.bodyMinor' : 'vault.age.body')}</Para>
            <GlassCta small testID="vault-age-withdraw" label={tr('vault.age.withdraw')} onPress={() => setAgeOpen(true)} />
          </Card>
        ) : null}

        {session ? (
          <Card testID="vault-phone" gap={space.s8}>
            <CardTitle>{tr('vault.phone')}</CardTitle>
            <Para size={12} line={1.45}>{tr('vault.phone.sub')}</Para>
            <PairRow label={tr('vault.phone.this')} sub={tr(session.kind === 'email' ? 'vault.kind.email' : 'vault.kind.google')} value={tr('vault.phone.now')} />
            {prev && prevDays !== null ? (
              <PairRow past testID="vault-prev-phone" label={tr('vault.phone.prev', { model: isolated(prev.model) })} sub={prev.how === 'replaced' ? tr('vault.phone.prevHow') : undefined}
                value={prevDays === 0 ? tr('vault.phone.ago0') : prevDays === 1 ? tr('vault.phone.ago1') : tr('vault.phone.agoN', { n: prevDays })} />
            ) : null}
            {emailOn ? <Para size={12} line={1.45}>{tr('vault.phone.mail')}</Para> : null}
            <PairRow label={session.email} />
            {emailOn && newPhone ? <Note testID="vault-newphone">{tr(session.kind === 'email' ? 'vault.newPhone.email' : 'vault.newPhone.google', { until })}</Note> : null}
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
          {KEPT.map(([k, f]) => <PairRow key={k} label={tr(k)} value={tr(f)} valueWidth={KEPT_VALUE_WIDTH} />)}
          <PairRow label={tr('vault.k.tuning')} value={tr('vault.k.tuningFor')} valueWidth={KEPT_VALUE_WIDTH} />
          <PairRow label={tr('vault.k.baseline')} value={tr('vault.k.baselineFor')} valueWidth={KEPT_VALUE_WIDTH} />
          {minor ? <PairRow label={tr('vault.k.turn18')} value={tr('vault.k.turn18For')} valueWidth={KEPT_VALUE_WIDTH} /> : null}
          <Para line={1.55}>{tr('vault.encrypted')}</Para>
        </Card>

        <View style={{ paddingTop: space.s20, gap: space.s12 - space.s2 }}>
          <Para tone={3} size={12} style={{ textAlign: 'center' }}>{tr('vault.deleteNote')}</Para>
          <OutlineCta testID="vault-delete" label={tr('vault.delete')} onPress={() => a.openSheet({ kind: 'del' })} />
        </View>
      </FirstRead>
    </PageScroll>
    {ageOpen ? <AgeWithdrawDialog onClose={() => setAgeOpen(false)} /> : null}
    {wdOpen ? <WithdrawConsentDialog onClose={() => setWdOpen(false)} /> : null}
    </View>
  );
}
