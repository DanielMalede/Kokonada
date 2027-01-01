// P9 "אישי" (V.you, prototype.html line 578) drawn as the prototype draws it: a back bar, the account's letter on the
// pebble, the account's name and kind, then glass groups under their labels: connections, music, on this phone, your data
// and the legal documents. The pebble itself is the surface's (SCN.you, radius 40 at y 128); this screen keeps its band
// clear with PebbleSpace and puts the letter on it.
// The Kokonada lock (with "when to lock"), the living-background switch and the language "like the phone" are drawn from
// stateBridge.ts (the store's own members). The language sheet is LangSheet, opened by the store. Not built (TASKS rows UI-806,
// UI-808): Garmin Connect, the settings-until-18 group.
import React from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { SectionHead, BackBar, useUi } from '../../../app/ui/primitives';
import { PebbleSpace } from '../../../app/ui/Pebble';
import { PGText } from '../../../design/pg/components/PGText';
import { EnterView } from '../../../design/pg/motion/Enter';
import { GlassScrollView } from '../../../design/pg/glass/GlassScrollView';
import { pebbleInk } from '../../../design/pg/components/pebbleInk';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { layout, rgba, space, stroke } from '../../../app/theme/pebble';
import { ACCOUNT_LINE_SIZE, AVATAR_RADIUS, AVATAR_SIZE, COLOURED_FROM, SCROLL_TOP_FADE, YOU_BLOCK_MIN, YOU_PEBBLE_TAIL } from './metrics';
import type { StrKey } from '../../../i18n/v3/t';
import type { Variety } from '../../../net/wire';
import { HealthConnectConnRow, SpotifyConnRow, StrapConnRow } from './ConnectionRows';
import { Group, Row } from './kit';
import { LANG_NAMES } from './LangSheet';
import { AppLockAfter, AppLockToggle, FieldRow } from './LockRows';
import { useAccountName, useFieldPrefs, useLockPrefs, useSystemLang } from './stateBridge';
import { VARIETY_STEPS } from './VarietyRow';

/** The music row's sub line leads with the chosen variety word (prototype L582: `ADV[S.adv] · סט של N דק׳`), the same words as the music screen's bar. */
const VARIETY_WORD: Record<Variety, StrKey> = Object.fromEntries(VARIETY_STEPS.map((v, i) => [v, `music.variety.${i}` as StrKey])) as Record<Variety, StrKey>;
/** The account block sits 10dp under the pebble (prototype: the name at y 178, the pebble ends at 168). */
const BACK_TOP = layout.screenTop - 12;

/**
 * The letter on the pebble takes the pebble's ink (prototype L700, the shared `pebbleInk`): dark on a light mood colour, white on a deep one,
 * and the screen's own text colour on the clear pebble of a person with no mood yet.
 */
function Letter({ letter }: { letter: string }) {
  const { theme } = useUi();
  const { palette, mk } = usePG();
  const ink = pebbleInk(palette, theme === 'day', mk >= COLOURED_FROM);
  return <PGText step="voice.m" color={ink} style={{ textAlign: 'center', includeFontPadding: false }} testID="you-letter">{letter}</PGText>;
}

function AccountBlock({ email, name, kind, letter }: { email: string | null; name: string | null; kind: 'email' | 'google' | null; letter: string }) {
  const tr = useT();
  const { c } = useUi();
  return (
    <>
      <PebbleSpace
        // The name starts 10 under the pebble (L579: 178 under its 168).
        tail={YOU_PEBBLE_TAIL}
        fallback={(
          <View style={{ alignSelf: 'center', width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: AVATAR_RADIUS, alignItems: 'center', justifyContent: 'center', borderWidth: stroke.hairline, borderColor: rgba(c.glassBorder), backgroundColor: rgba(c.chipFill) }}>
            <Letter letter={letter} />
          </View>
        )}
      >
        {({ cx, cy }) => (
          <View pointerEvents="none" style={{ position: 'absolute', left: cx - 30, top: cy - 24, width: 60, height: 48, alignItems: 'center', justifyContent: 'center', direction: 'ltr' }}>
            <Letter letter={letter} />
          </View>
        )}
      </PebbleSpace>
      {email || name ? (
        <View testID="you-account" style={{ alignItems: 'center', gap: space.s2, minHeight: YOU_BLOCK_MIN }}>
          {name && kind === 'google'
            ? <PGText step="voice.s" testID="you-name" style={{ textAlign: 'center' }}>{name}</PGText>
            : <PGText step="label" weight={500} style={{ fontSize: ACCOUNT_LINE_SIZE, lineHeight: ACCOUNT_LINE_SIZE * 1.45, textAlign: 'center', writingDirection: 'ltr' }}>{email}</PGText>}
          <PGText step="caption" tone={2} style={{ textAlign: 'center' }}>{tr(kind === 'email' ? 'you.acct.email' : 'you.acct.google')}</PGText>
        </View>
      ) : null}
    </>
  );
}

export function YouScreen() {
  const tr = useT();
  const a = useActions();
  const lock = useLockPrefs();
  // Above 100% the account lines outgrow the block's 58 and the first heading would follow them at once: the list gets its own top room (RA-8).
  const { fontScale } = usePG();
  const listTop = fontScale > 1 ? space.s12 + space.s8 : 0;
  const field = useFieldPrefs();
  const sysLang = useSystemLang();
  const { lang, grantId, session, nextLen, notif, prefs, emailAccounts } = useApp(useShallow((s) => ({
    emailAccounts: s.emailAccounts, lang: s.lang, grantId: s.grantId, session: s.session, nextLen: s.nextPlan?.persistent.setLenMin ?? null,
    notif: s.device.notif, prefs: s.device.prefs,
  })));
  const email = session?.email ?? null;
  const name = useAccountName();
  const variety = useApp((s) => s.nextPlan?.persistent.variety);
  const shownName = session?.kind === 'google' ? name : null;
  const letter = shownName ? shownName[0].toUpperCase() : email ? email[0].toUpperCase() : tr('you.letter');
  const isEmail = session?.kind === 'email';

  const ntfSub: StrKey = notif.denied ? 'you.ntf.denied' : !notif.enabled ? 'you.ntf.unasked' : prefs.reminder && !notif.channelBlocked ? 'you.ntf.remind' : 'you.ntf.off';
  const remTime: StrKey = prefs.reminderTime === 'morning' ? 'notif.morning' : prefs.reminderTime === 'midday' ? 'notif.midday' : 'notif.evening';

  return (
    <EnterView testID="you">
      <View style={{ paddingTop: BACK_TOP, paddingHorizontal: layout.screenX }}>
        <BackBar label={tr('common.back')} onPress={() => a.back()} />
      </View>
      <View style={{ paddingHorizontal: layout.screenX }}>
        <AccountBlock email={email} name={shownName} kind={session?.kind ?? null} letter={letter} />
      </View>
      <GlassScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} fadeTop={SCROLL_TOP_FADE} fadeBottom={0} style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: listTop, paddingHorizontal: layout.screenX, paddingBottom: space.s40, gap: space.s8 }}>
        <SectionHead>{tr('you.connections')}</SectionHead>
        <Group testID="group-connections">
          <SpotifyConnRow />
          <HealthConnectConnRow />
          <StrapConnRow />
        </Group>

        <SectionHead>{tr('you.musicSection')}</SectionHead>
        <Group>
          <Row title={tr('you.music')} sub={nextLen ? (variety ? `${tr(VARIETY_WORD[variety])} · ${tr('you.musicSub', { m: nextLen })}` : tr('you.musicSub', { m: nextLen })) : undefined} chevron onPress={() => a.go('music')} />
        </Group>

        <SectionHead>{tr('you.onPhone')}</SectionHead>
        <Group testID="group-phone">
          <Row title={tr('notif.title')} sub={tr(ntfSub, { at: tr(remTime) })} chevron onPress={() => a.go('notif')} />
          <Row title={tr('you.lang')} sub={sysLang.value === 'sys' ? tr('lang.sys') : LANG_NAMES[lang]} chevron onPress={() => a.openSheet({ kind: 'lang' })} />
          <AppLockToggle lock={lock} />
          {lock.on ? <AppLockAfter lock={lock} /> : null}
        </Group>

        <SectionHead>{tr('you.data')}</SectionHead>
        <Group testID="group-data">
          {isEmail ? <Row title={tr('you.pw')} chevron onPress={() => a.openSheet({ kind: 'pwchg' })} /> : null}
          {isEmail ? <Row title={tr('you.em')} sub={email ?? undefined} chevron onPress={() => a.openSheet({ kind: 'emchg' })} /> : null}
          {isEmail && emailAccounts ? <Row title={tr('you.google')} sub={tr(session?.googleLinked ? 'you.google.on' : 'you.google.off')} chevron onPress={() => a.openSheet({ kind: session?.googleLinked ? 'gunlink' : 'glinkacct' })} /> : null}
          {session && !isEmail ? <Row title={tr('you.mailRow')} sub={tr('you.mailFromGoogle')} /> : null}
          <Row title={tr('vault.export')} chevron onPress={() => a.openSheet({ kind: 'exp' })} />
          {/* Always the prototype's title (L584), which says phones, rights and account deletion are in there too; with a consent given the sub line keeps saying that it can be withdrawn there. */}
          <Row title={tr('you.vault')} sub={grantId ? tr('you.withdraw') : undefined} chevron onPress={() => a.go('vault')} />
          <Row title={tr('logout.go')} chevron onPress={() => a.openSheet({ kind: 'logout' })} />
        </Group>

        <SectionHead>{tr('field.title')}</SectionHead>
        <Group testID="group-field"><FieldRow field={field} /></Group>

        <Group testID="group-docs">
          <Row title={tr('doc.what')} sub={tr(grantId ? 'you.consentSub.given' : 'you.consentSub.preview')} chevron onPress={() => a.openDoc('what')} />
          <Row title={tr('doc.privacy')} chevron onPress={() => a.openDoc('privacy')} />
          <Row title={tr('doc.terms')} chevron onPress={() => a.openDoc('terms')} />
          <Row title={tr('you.about')} chevron onPress={() => a.go('about')} />
        </Group>
      </GlassScrollView>
    </EnterView>
  );
}
