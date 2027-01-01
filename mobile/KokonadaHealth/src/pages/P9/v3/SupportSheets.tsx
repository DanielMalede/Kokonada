// P9 rights, support and terms (SH.support, SH.rights, SH.nomail, SH.termschg, SH.polchg, SH.aireport). Addresses and
// the dates the copy names are the prototype's bracketed placeholders until the owner supplies them (owner (c)); a
// placeholder is never handed to a mail app.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useActions, useAppStore, useT } from '../../../app/AppContext';
import { EqualPair, GlassButton, PrimaryButton, QuietButton, Sheet, Txt, SheetHead } from '../../../app/ui/primitives';
import { Dialog } from '../../../app/ui/forms';
import { Card, Group, Row } from './kit';
import type { StrKey } from '../../../i18n/v3/t';
import { addressIsSet } from '../../../i18n/v3/supportAddress';
import type { SentenceKey } from '../../../net/wire';
import { openKind } from '../../../state/v3/openSheet';
import { space } from '../../../app/theme/pebble';
import { useOnce } from './useOnce';

export function SupportSheet() {
  const tr = useT();
  const a = useActions();
  return (
    <Sheet onClose={() => a.closeSheet()} testID="support-sheet">
      <SheetHead title={tr('support.title')} closeLabel={tr('common.close')} onClose={() => a.closeSheet()} />
      <Txt v="body" tone={2}>{tr('support.write')} {tr('support.address')}{tr('support.reply')}</Txt>
      <Txt v="caption" tone={2}>{tr('support.attached')}</Txt>
      <PrimaryButton label={tr('support.mail')} onPress={() => { void a.writeSupport('mail'); }} />
      <GlassButton label={tr('support.abuse')} onPress={() => { void a.writeSupport('abuse'); }} />
      {/* L895: the last two are links, centred, not two more buttons */}
      <View style={styles.links}>
        <QuietButton underline label={tr('vault.rights')} onPress={() => a.openSheet({ kind: 'rights' })} />
        <QuietButton underline label={tr('support.lost')} onPress={() => a.openSheet({ kind: 'lost' })} />
      </View>
    </Sheet>
  );
}

export function RightsSheet() {
  const tr = useT();
  const a = useActions();
  const go = (screen: 'vault') => a.go(screen);
  const store = useAppStore();
  const copy = useOnce();
  return (
    <Sheet onClose={() => a.closeSheet()} testID="rights-sheet">
      <SheetHead title={tr('rights.title')} closeLabel={tr('common.close')} onClose={() => a.closeSheet()} />
      <Txt v="body" tone={2}>{tr('rights.sentTo')} {tr('support.address')}{tr('rights.within')}</Txt>
      <Group testID="group-rights">
        <Row chevron title={tr('rights.copy')} sub={tr('rights.copy.sub')} onPress={() => { void copy.run(() => a.exportAll()).then((r) => { if (r === undefined || openKind(store.getState()) !== 'rights') return; /* closed meanwhile: the store has said the rest (D-2) */ if (r === 'reauth_needed') a.openSheet({ kind: 'expauth', then: 'export' }); else if (r !== 'stepup') a.openSheet({ kind: 'exp' }); }); }} />
        <Row chevron title={tr('rights.fix')} sub={tr('rights.fix.sub')} onPress={() => { void a.writeSupport('rights'); }} />
        <Row chevron title={tr('rights.restrict')} sub={tr('rights.restrict.sub')} onPress={() => { void a.writeSupport('rights'); }} />
        <Row chevron title={tr('rights.withdraw')} sub={tr('rights.withdraw.sub')} onPress={() => go('vault')} />
        <Row chevron title={tr('rights.delete')} sub={tr('rights.delete.sub')} onPress={() => a.openSheet({ kind: 'del' })} />
        <Row chevron title={tr('rights.complain')} sub={tr('rights.complain.sub')} onPress={() => { void a.writeSupport('rights'); }} />
        <Row chevron title={tr('rights.other')} sub={tr('rights.other.sub')} onPress={() => { void a.writeSupport('rights'); }} />
      </Group>
      <Txt v="label" bold>{tr('rights.complaints')}</Txt>
      <Txt v="caption" tone={2}>{tr('rights.complaints.body')}</Txt>
    </Sheet>
  );
}

/** No mail app: copy the address or the details and send from anywhere. */
export function NoMailDialog() {
  const tr = useT();
  const a = useActions();
  return (
    <Dialog onClose={() => a.closeSheet()} testID="nomail">
      <Txt v="voiceS">{tr(addressIsSet(tr('support.address')) ? 'nomail.title' : 'nomail.unset')}</Txt>
      <Txt v="body" tone={2}>{tr('nomail.body')}</Txt>
      {/* L1119: the address is a glass tile, centred; the two copies stand side by side; "close" is the link under them */}
      <Card testID="nomail-address"><Txt v="body" style={styles.centred}>{tr('support.address')}</Txt></Card>
      <EqualPair testID="nomail-actions" buttons={[
        { testID: 'nomail-copy-address', label: tr('nomail.copyAddr'), onPress: () => { void a.copySupport('address'); } },
        { testID: 'nomail-copy-details', label: tr('nomail.copyInfo'), onPress: () => { void a.copySupport('details'); } },
      ]} />
      <QuietButton underline label={tr('common.close')} onPress={() => a.closeSheet()} />
    </Dialog>
  );
}

/** The terms changed: agree or decline; the scrim does not close it. Declining still leaves export and deletion. */
export function TermsChgSheet() {
  const tr = useT();
  const a = useActions();
  return (
    <Sheet testID="termschg-sheet" handle={false}>
      <Txt v="voiceS">{tr('termschg.title')}</Txt>
      <Txt v="body" tone={2}>{tr('termschg.body')}</Txt>
      <QuietButton underline label={tr('termschg.read')} onPress={() => a.openDoc('terms')} />
      <EqualPair testID="termschg-actions" buttons={[
        { testID: 'termschg-no', label: tr('termschg.no'), onPress: () => a.termsDecline() },
        { testID: 'termschg-ok', label: tr('termschg.ok'), onPress: () => a.termsAccept() },
      ]} />
      <Txt v="caption" tone={3}>{tr('termschg.alt')}</Txt>
    </Sheet>
  );
}

export function PolChgSheet() {
  const tr = useT();
  const a = useActions();
  return (
    <Sheet onClose={() => a.closeSheet()} testID="polchg-sheet">
      <Txt v="voiceS">{tr('polchg.title')}</Txt>
      <Txt v="body" tone={2}>{tr('polchg.body')}</Txt>
      <EqualPair testID="polchg-actions" buttons={[
        { testID: 'polchg-ok', label: tr('common.gotIt'), onPress: () => a.closeSheet() },
        { testID: 'polchg-read', label: tr('polchg.read'), onPress: () => a.openDoc('privacy') },
      ]} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  links: { alignItems: 'center' },
  centred: { textAlign: 'center' },
});

const KINDS: Array<['offensive' | 'untrue' | 'other', StrKey]> = [['offensive', 'aireport.offensive'], ['untrue', 'aireport.untrue'], ['other', 'aireport.other']];

/**
 * Report the explanation sentence of a set (H-13, BE-843). `sentence` is the text shown here; the server is told only which
 * sentence of which moment (`momentId`, `sentenceKey`) and the reason, never the text.
 */
export function AiReportSheet({ sentence, momentId, sentenceKey }: { sentence: string; momentId: string; sentenceKey: SentenceKey }) {
  const tr = useT();
  const a = useActions();
  const [kind, setKind] = useState<'offensive' | 'untrue' | 'other' | null>(null);
  const [note, setNote] = useState<StrKey | null>(null);
  const once = useOnce();
  const send = async () => {
    if (!kind) return;
    const r = await once.run(() => a.reportSentence(kind, { momentId, sentenceKey }).catch(() => 'failed' as const));
    if (r === undefined) return;
    setNote(r === 'unavailable' ? 'aireport.unavailable' : r === 'gone' ? 'aireport.gone' : r === 'failed' ? 'e.err.offline' : null);
  };
  return (
    <Sheet onClose={() => a.closeSheet()} testID="aireport-sheet">
      <SheetHead title={tr('aireport.title')} closeLabel={tr('common.close')} onClose={() => a.closeSheet()} />
      <Txt v="body" tone={2}>{tr('aireport.body', { sentence })}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }}>
        {KINDS.map(([k, label]) => <GlassButton key={k} label={tr(label)} selected={kind === k} onPress={() => setKind(k)} />)}
      </View>
      {note ? <Txt v="label" live testID="aireport-note">{tr(note)}</Txt> : null}
      <PrimaryButton label={tr('aireport.send')} disabled={!kind} busy={once.busy} onPress={() => { void send(); }} />
    </Sheet>
  );
}
