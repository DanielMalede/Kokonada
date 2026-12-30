// P5 consent for body data (DEC-212, DEC-214) and its withdrawal. A legal surface: the pebble is neutral whatever
// the mood or the body says (rule R-07). The copy is the prototype's, verbatim (owner (c); see the progress file
// for the retention line): this file changes layout, spacing, type and glass only, never a word, and nothing that has to be read
// before agreeing is shortened, hidden or moved out of reach. "לאשר" and "לא עכשיו" are two equal glass buttons (rule R-04);
// with a grant the screen offers the withdrawal, an erasure dialog (rule R-04).
// Prototype V.consent (L515, he-dark/consent.json): a glass sheet 86% high over a scrim, its handle, a 28 px shield, the title
// (voice.m 32), the 14 px lead, then the sections each under a hairline (title 14 px weight 500, text 14 px text.2 at 1.45);
// the choices (50 high, side by side, 12 apart) and the privacy link stay under the scrolling text.
import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { ErasureDialog, Glyph, GlassButton, Sheet, Txt, useUi } from '../../../app/ui/primitives';
import type { StrKey } from '../../../i18n/v3/t';
import { radius, rgba, space, stroke } from '../../../app/theme/pebble';
import { useLeaveLayer } from '../../../design/pg/components/layers';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { QuietButton } from '../../../design/pg/components/Buttons';
import { useConsentOutdated } from '../../P12/v3/entryState';
import { BusyCta, GlassNote, LINK_CENTER, LINK_START } from '../../P12/v3/entryKit';
import { M } from '../../P12/v3/entryMetrics';
import { useSecureScreen } from '../../../native/secureScreen';

const SECTIONS: Array<[StrKey, StrKey]> = [
  ['consent.s.who', 'consent.s.who.body'], ['consent.s.from', 'consent.s.from.body'], ['consent.s.what', 'consent.s.what.body'],
  ['consent.s.when', 'consent.s.when.body'], ['consent.s.why', 'consent.s.why.body'], ['consent.s.sees', 'consent.s.sees.body'],
  ['consent.s.keep', 'consent.s.keep.body'], ['consent.s.how', 'consent.s.how.body'],
];
const W500 = { fontWeight: '500' as const };

export function ConsentScreen() {
  useSecureScreen();
  const tr = useT();
  const a = useActions();
  /** The dialog falls as it stands, and is let go when it is down (T-7). */
  const { leave } = useLeaveLayer();
  const { c } = useUi();
  const { grantId, online, serverDown, minor, wdPending } = useApp(useShallow((s) => ({ wdPending: !!s.withdrawPending, grantId: s.grantId, online: s.online, serverDown: s.serverDown, minor: s.minor })));
  const outdated = useConsentOutdated();
  const [note, setNote] = useState<StrKey | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  // One save and one withdrawal at a time (UI-987): two presses inside one frame both ran before the busy state drew, and
  // a request that threw left "saving" (or the withdrawal dialog's busy) up for good with nothing said.
  const inFlight = useRef(false);
  const agree = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    const r = await a.giveConsent().catch(() => 'error' as const);
    inFlight.current = false;
    setSaving(false);
    setNote(r === 'offline' ? 'consent.offline' : r === 'error' ? 'consent.notSaved' : null);
  };

  const withdraw = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    await a.withdrawConsent().catch(() => undefined);
    inFlight.current = false;
    setBusy(false);
    setConfirm(false);
  };

  const actions = (
    <>
      {note && grantId ? <GlassNote role="alert" testID="consent-note" text={tr(note)} /> : null}
      {grantId ? (
        <GlassButton label={tr('wd.go')} onPress={() => setConfirm(true)} size="cta" style={{ minHeight: 50 }} />
      ) : saving ? (
        <BusyCta text={tr('consent.saving')} />
      ) : note ? (
        // A save that failed (L518): the words and the two ways on are one note, 12/14 inside, the buttons in two equal columns, 10 apart.
        <GlassPanel usage="tiles" radius={radius.note} testID="consent-note" style={{ paddingVertical: M.noteChoicePadY, paddingHorizontal: M.fieldPadX, gap: M.noteChoiceGap }}>
          <Txt v="label" live>{tr(note)}</Txt>
          <View style={{ flexDirection: 'row', gap: M.noteChoiceGap }}>
            <GlassButton testID="consent-notnow" label={tr('consent.notNow')} onPress={() => { setNote(null); a.back(); }} style={{ flex: 1, minHeight: 50 }} />
            <GlassButton testID="consent-retry" label={tr('common.tryAgain')} onPress={() => { setNote(null); void agree(); }} style={{ flex: 1, minHeight: 50 }} />
          </View>
        </GlassPanel>
      ) : (
        // A consent choice: the two answers are equal (R-04), side by side, neither one the primary. The prototype puts the
        // refusal first (L515: consentNo, consentYes).
        // While a withdrawal is on its way the consent cannot be given again (prototype L1372): the agree button is off and a note says when.
        <>
          {wdPending ? <GlassNote testID="consent-wd-note" text={tr('connect.afterWd')} /> : null}
          <View testID="consent-choices" style={{ flexDirection: 'row', gap: space.s12 }}>
            <GlassButton testID="consent-choice" label={tr('consent.no')} onPress={() => a.back()} style={{ flex: 1, minHeight: 50 }} />
            <GlassButton testID="consent-choice" label={tr('consent.yes')} disabled={wdPending} onPress={() => { void agree(); }} style={{ flex: 1, minHeight: 50 }} />
          </View>
        </>
      )}
      <QuietButton underline testID="consent-privacy" label={tr('consent.privacy')} onPress={() => a.openDoc('privacy')} style={LINK_CENTER} />
    </>
  );

  return (
    <View testID="consent" style={{ flex: 1 }}>
      {/* Only the sheet is hidden from TalkBack while the withdrawal is asked; the dialog is its sibling, so it stays reachable. */}
      <View testID="consent-behind" style={{ flex: 1 }} importantForAccessibility={confirm ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={confirm}>
      {/* The shield, the title and the lead stay; the short tile and the sections scroll under them (:516-517). */}
      <Sheet testID="consent-sheet" tall fadeBody actions={actions} head={(
        <View testID="consent-head" style={{ gap: space.s12 }}>
          <View style={{ marginTop: space.s4 }}><Glyph name="shield" sizeDp={28} color={rgba(c.text2)} testID="consent-shield" /></View>
          {grantId ? <QuietButton underline testID="consent-back" label={tr('common.back')} onPress={() => a.back()} style={LINK_START} /> : null}
          <Txt v="voiceM">{tr('consent.title')}</Txt>
          {outdated ? <GlassNote testID="consent-updated" text={tr('consent.updated')} /> : null}
          <Txt v="label" tone={2} style={{ marginTop: -M.leadPull }}>{tr('consent.sub')}</Txt>
        </View>
      )}>
        <GlassPanel usage="tiles" radius={radius.tile} testID="consent-short" style={{ paddingVertical: M.tilePadY, paddingHorizontal: M.tilePadX, gap: M.labelGap }}>
          <Txt v="label" style={[W500, { lineHeight: 14 * 1.5 }]}>{tr('consent.shortTitle')}</Txt>
          <Txt v="label" tone={2} style={{ lineHeight: 14 * 1.5 }}>{tr('consent.short')}</Txt>
          {minor ? <Txt v="label" tone={2} testID="consent-minor-ask" style={{ lineHeight: 14 * 1.5 }}>{tr('consent.minorAsk')}</Txt> : null}
        </GlassPanel>
        {SECTIONS.map(([h, b]) => (
          <View key={h} testID="consent-section" style={{ borderTopWidth: stroke.hairline, borderColor: rgba(c.hairline), paddingTop: M.sectionTop }}>
            <Txt v="label" style={W500}>{tr(h)}</Txt>
            <Txt v="label" tone={2} style={{ lineHeight: 14 * 1.45 }}>{tr(b)}</Txt>
          </View>
        ))}
      </Sheet>
      </View>
      {confirm ? (
        <ErasureDialog
          title={tr('wd.title')}
          lines={[tr(online && !serverDown ? 'wd.body' : 'wd.offline'), tr('wd.again')]}
          cannotRestore={tr('wd.cannotRestore')}
          confirm={tr('wd.go')}
          cancel={tr('wd.keep')}
          busy={busy} onBusy={() => a.showToast('saving.wait')}
          onConfirm={() => { void withdraw(); }}
          onCancel={() => leave(() => setConfirm(false))}
        />
      ) : null}
    </View>
  );
}
