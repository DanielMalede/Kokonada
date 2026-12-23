// P9 "אישי" (V.you, prototype.html line 578) drawn as the prototype draws it: a back bar, the account's letter on the
// pebble, the account's name and kind, then glass groups under their labels: connections, music, on this phone, your data
// and the legal documents. The pebble itself is the surface's (SCN.you, radius 40 at y 128); this screen keeps its band
// clear with PebbleSpace and puts the letter on it.
// The Kokonada lock (with "when to lock"), the living-background switch and the language "like the phone" are drawn from
// stateBridge.ts and show once the state lane publishes them. Not built (TASKS rows UI-806, UI-808): Garmin Connect, the
// settings-until-18 group, a Google link or unlink.
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Sheet } from '../../../app/ui/primitives';
import { PebbleSpace } from '../../../app/ui/Pebble';
import { PGText } from '../../../design/pg/components/PGText';
import { EnterView } from '../../../design/pg/motion/Enter';
import { useGlassScroll } from '../../../design/pg/glass/GlassPanel';
import { layout, space } from '../../../app/theme/pebble';
import type { Lang } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';
import { HealthConnectConnRow, SpotifyConnRow, StrapConnRow } from './ConnectionRows';
import { BackBar, CheckGlyph, Group, Lbl, Row, SheetHead } from './kit';
import { AppLockAfter, AppLockToggle, FieldRow } from './LockRows';
import { useFieldPrefs, useLockPrefs, useSystemLang, type SystemLang } from './stateBridge';

/** Each language by its own name, whatever the app's language (endonyms; not translated). */
const LANG_NAMES: Record<Lang, string> = { he: 'עברית', en: 'English' };
/** The letter on the pebble is dark ink: the pebble's centre is its brightest part, by night and by day. */
const LETTER_INK = 'rgb(14, 27, 37)';
/** The account block sits 10dp under the pebble (prototype: the name at y 178, the pebble ends at 168). */
const BACK_TOP = layout.screenTop - 12;

function Letter({ letter }: { letter: string }) {
  return <PGText step="voice.m" color={LETTER_INK} style={{ textAlign: 'center', includeFontPadding: false }} testID="you-letter">{letter}</PGText>;
}

function AccountBlock({ email, kind, letter }: { email: string | null; kind: 'email' | 'google' | null; letter: string }) {
  const tr = useT();
  return (
    <>
      <PebbleSpace
        fallback={(
          <View style={{ alignSelf: 'center', width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', backgroundColor: 'rgba(63,216,240,0.25)' }}>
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
      {email ? (
        <View testID="you-account" style={{ alignItems: 'center', gap: space.s2 }}>
          <PGText step="label" weight={500} style={{ fontSize: 18, lineHeight: 18 * 1.45, textAlign: 'center', writingDirection: 'ltr' }}>{email}</PGText>
          <PGText step="caption" tone={2} style={{ textAlign: 'center' }}>{tr(kind === 'email' ? 'you.acct.email' : 'you.acct.google')}</PGText>
        </View>
      ) : null}
    </>
  );
}

/** The language sheet: a choice of one (a radio group with a drawn tick). "Like the phone" and the note under the list show when the state lane offers them (SystemLang). */
export function LangSheet({ onClose, sys }: { onClose: () => void; sys?: SystemLang | null }) {
  const tr = useT();
  const a = useActions();
  const lang = useApp((s) => s.lang);
  const current: 'sys' | 'he' | 'en' = sys ? sys.value : lang;
  const pick = (v: 'sys' | 'he' | 'en') => {
    if (sys) { sys.set(v); onClose(); return; }
    if (v !== 'sys') { a.setLang(v); onClose(); }
  };
  const options: { id: 'sys' | 'he' | 'en'; name: string; sub?: string }[] = [
    ...(sys ? [{ id: 'sys' as const, name: tr('lang.sys'), sub: tr('lang.sysSub') }] : []),
    { id: 'he', name: LANG_NAMES.he }, { id: 'en', name: LANG_NAMES.en },
  ];
  return (
    <Sheet onClose={onClose} testID="lang-sheet">
      <SheetHead title={tr('you.langSheet.title')} closeLabel={tr('common.close')} onClose={onClose} />
      <Group testID="lang-options">
        {options.map((o) => (
          <Row key={o.id} testID={`lang-${o.id}`} role="radio" state={{ checked: current === o.id, selected: current === o.id }} title={o.name} sub={o.sub}
            trailing={current === o.id ? <CheckGlyph testID="lang-check" /> : <View style={{ width: 16 }} />} onPress={() => pick(o.id)} />
        ))}
      </Group>
      {sys ? <PGText step="caption" tone={3} testID="lang-note" style={{ textAlign: 'left', lineHeight: 12 * 1.5 }}>{tr(sys.blocked ? 'lang.noteSet' : 'lang.note')}</PGText> : null}
    </Sheet>
  );
}

export function YouScreen() {
  const tr = useT();
  const a = useActions();
  const glassScroll = useGlassScroll();
  const [langOpen, setLangOpen] = useState(false);
  const lock = useLockPrefs();
  const field = useFieldPrefs();
  const sysLang = useSystemLang();
  const { lang, grantId, session, nextLen, notif, prefs } = useApp(useShallow((s) => ({
    lang: s.lang, grantId: s.grantId, session: s.session, nextLen: s.nextPlan?.persistent.setLenMin ?? null,
    notif: s.device.notif, prefs: s.device.prefs,
  })));
  const email = session?.email ?? null;
  const letter = email ? email[0].toUpperCase() : tr('you.letter');
  const isEmail = session?.kind === 'email';

  const ntfSub: StrKey = notif.denied ? 'you.ntf.denied' : !notif.enabled ? 'you.ntf.unasked' : prefs.reminder && !notif.channelBlocked ? 'you.ntf.remind' : 'you.ntf.off';
  const remTime: StrKey = prefs.reminderTime === 'morning' ? 'notif.morning' : prefs.reminderTime === 'midday' ? 'notif.midday' : 'notif.evening';

  return (
    <EnterView testID="you">
      <View style={{ paddingTop: BACK_TOP, paddingHorizontal: layout.screenX }}>
        <BackBar label={tr('common.back')} onPress={() => a.back()} />
      </View>
      <View style={{ paddingHorizontal: layout.screenX }}>
        <AccountBlock email={email} kind={session?.kind ?? null} letter={letter} />
      </View>
      <ScrollView {...glassScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} fadingEdgeLength={{ start: 84, end: 170 }} style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: space.s12 + space.s8, paddingHorizontal: layout.screenX, paddingBottom: space.s40, gap: space.s8 }}>
        <Lbl>{tr('you.connections')}</Lbl>
        <Group testID="group-connections">
          <SpotifyConnRow />
          <HealthConnectConnRow />
          <StrapConnRow />
        </Group>

        <Lbl>{tr('you.musicSection')}</Lbl>
        <Group>
          <Row title={tr('you.music')} sub={nextLen ? tr('you.musicSub', { m: nextLen }) : undefined} chevron onPress={() => a.go('music')} />
        </Group>

        <Lbl>{tr('you.onPhone')}</Lbl>
        <Group testID="group-phone">
          <Row title={tr('notif.title')} sub={tr(ntfSub, { at: tr(remTime) })} chevron onPress={() => a.go('notif')} />
          <Row title={tr('you.lang')} sub={sysLang?.value === 'sys' ? tr('lang.sys') : LANG_NAMES[lang]} chevron onPress={() => setLangOpen(true)} />
          {lock ? <AppLockToggle lock={lock} /> : null}
          {lock?.on ? <AppLockAfter lock={lock} /> : null}
        </Group>

        <Lbl>{tr('you.data')}</Lbl>
        <Group testID="group-data">
          {isEmail ? <Row title={tr('you.pw')} chevron onPress={() => a.openSheet({ kind: 'pwchg' })} /> : null}
          {isEmail ? <Row title={tr('you.em')} sub={email ?? undefined} chevron onPress={() => a.openSheet({ kind: 'emchg' })} /> : null}
          {session && !isEmail ? <Row title={tr('you.mailRow')} sub={tr('you.mailFromGoogle')} /> : null}
          <Row title={tr('vault.export')} chevron onPress={() => a.openSheet({ kind: 'exp' })} />
          <Row title={tr(grantId ? 'you.withdraw' : 'you.vault')} chevron onPress={() => a.go('vault')} />
          <Row title={tr('logout.go')} chevron onPress={() => a.openSheet({ kind: 'logout' })} />
        </Group>

        {field ? <><Lbl>{tr('field.title')}</Lbl><Group testID="group-field"><FieldRow field={field} /></Group></> : null}

        <Group testID="group-docs">
          <Row title={tr('doc.what')} sub={tr(grantId ? 'you.consentSub.given' : 'you.consentSub.preview')} chevron onPress={() => a.openDoc('what')} />
          <Row title={tr('doc.privacy')} chevron onPress={() => a.openDoc('privacy')} />
          <Row title={tr('doc.terms')} chevron onPress={() => a.openDoc('terms')} />
          <Row title={tr('you.about')} chevron onPress={() => a.go('about')} />
        </Group>
      </ScrollView>
      {langOpen ? <LangSheet sys={sysLang} onClose={() => setLangOpen(false)} /> : null}
    </EnterView>
  );
}
