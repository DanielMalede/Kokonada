// P9 export and sharing (SH.exp, SH.expauth, SH.share, SH.photodeny). The export needs a connection and the phone's
// own confirmation (screen lock, or a password / Google when there is none; a code from the email first on a new
// phone), and sends a mail on every export. Nothing is saved on the phone when the connection drops.
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useAppStore, useT } from '../../../app/AppContext';
import { GoogleButton } from '../../../app/ui/GoogleButton';
import { GlassButton, GlassPanel, Glyph, Note, PrimaryButton, Sheet, Txt, SheetHead } from '../../../app/ui/primitives';
import { Dialog, Field } from '../../../app/ui/forms';
import { Group, Row } from './kit';
import { useOnce } from './useOnce';
import { NOTE_PAD_X_DP } from '../../../design/pg/components/metrics';
import { usePG } from '../../../design/pg/theme/PGProvider';

import type { StrKey } from '../../../i18n/v3/t';
import { radius, space } from '../../../app/theme/pebble';
import { bodyConsent } from '../../../state/v3/healthCards';
import { openKind } from '../../../state/v3/openSheet';
import { useSecureScreen } from '../../../native/secureScreen';

const ITEMS: Array<[StrKey, StrKey]> = [
  ['exp.i.account', 'exp.i.account.sub'], ['exp.i.consents', 'exp.i.consents.sub'], ['exp.i.moments', 'exp.i.moments.sub'],
  ['exp.i.feedback', 'exp.i.feedback.sub'], ['exp.i.learned', 'exp.i.learned.sub'], ['exp.i.music', 'exp.i.music.sub'],
  ['exp.i.tracks', 'exp.i.tracks.sub'], ['exp.i.body', 'exp.i.body.sub'], ['exp.i.inferred', 'exp.i.inferred.sub'],
  ['exp.i.devices', 'exp.i.devices.sub'],
];

/** False once the sheet has gone, so an answer that comes back later sets nothing. */
function useAlive() {
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  return alive;
}

/** The note on glass with the shield (.note gs, L677): the health warning, in its own words. */
function ShieldNote({ children, testID }: { children: string; testID?: string }) {
  return (
    <GlassPanel usage="tiles" radius={radius.note} testID={testID} style={styles.shieldNote}>
      <Glyph name="shield" />
      <View style={styles.shieldText}><Txt v="label" line={1.5}>{children}</Txt></View>
    </GlassPanel>
  );
}

export function ExpSheet() {
  useSecureScreen();
  const tr = useT();
  const a = useActions();
  const store = useAppStore();
  const env = usePG();
  // W-02: the mail sentences are true only where mail is sent, which is where email accounts are on (no mail transport otherwise).
  const emailOn = useApp((s) => s.emailAccounts);
  const { view, online, serverDown, unsent } = useApp(useShallow((s) => ({ view: s.exportView, online: s.online, serverDown: s.serverDown, unsent: s.pendingMoments.length })));
  const consent = useApp(bodyConsent);
  const owed = consent === 'owed';
  // L678: what the file holds of the body depends on the consent the server last said (MB-799): given, a withdrawal still owed, withdrawn, never given.
  // Not known claims nothing: the plain row, with no words under it. What was inferred is only there with the consent.
  const bodySub: StrKey | null = { granted: 'exp.i.body.sub', owed: 'exp.i.body.pending', withdrawn: 'exp.i.body.done', none: 'exp.i.body.none', unknown: null }[consent] as StrKey | null;
  const items = ITEMS.filter(([h]) => consent === 'granted' || h !== 'exp.i.inferred').map(([h, b]): [StrKey, StrKey | null] => [h, h === 'exp.i.body' ? bodySub : b]);
  const [note, setNote] = useState<StrKey | null>(null);
  const [saving, setSaving] = useState<'save' | 'share' | null>(null);
  const alive = useAlive();
  const offline = !online || serverDown;
  // What the export answered after the mailed code is said here too (the store keeps it for the sheet that is back on the screen); one left from an earlier try is not this sheet's.
  const resumed = useApp((s) => s.resumed);
  const seen = useRef(resumed);
  useEffect(() => {
    if (resumed === seen.current || resumed?.action !== 'export') return;
    if (resumed.outcome === 'failed') setNote('exp.fail');
    else if (resumed.outcome === 'offline') setNote('exp.offline');
  }, [resumed]);

  // MB-828: one request at a time; the phone answers a second one "error" while its prompt is up, and the sheet said "failed" under it.
  const once = useOnce();
  const go = async () => {
    setNote(null);
    const r = await a.exportAll();
    if (r === 'reauth_needed') { if (openKind(store.getState()) === 'exp') a.openSheet({ kind: 'expauth', then: 'export' }); } // RA-9: closed meanwhile, it asks for nothing
    else if (r === 'offline') setNote('exp.offline');
    else if (r === 'failed') setNote('exp.fail'); // the phone's own confirmation failed, or nothing could ask: the view is unchanged, so the sheet says it
  };
  const save = async (how: 'save' | 'share') => {
    // UI-982: one save or share at a time; a second press while one is out opened Android's share twice.
    if (saving) return;
    setSaving(how);
    const r = await (how === 'save' ? a.saveExport() : a.shareExport()).catch(() => 'failed' as const);
    if (alive.current) setSaving(null);
    if (r === 'unsupported') setNote('exp.noSave');
    else if (r === 'gone') setNote('exp.gone'); // the store went back to the start of the sheet
    else if (r === 'left_behind') setNote('exp.saveLeft');
    else if (r === 'failed') setNote(how === 'save' ? 'exp.saveFailed' : 'share.shareFailed');
    else if (r === 'ok') setNote(null); // the store closes the sheet and says where it was saved; 'no_space' is its toast
  };

  return (
    // L679: the person may leave while the file is made ("אפשר לסגור"); the store says when it is ready (exp.readyLater).
    <Sheet onClose={() => a.closeSheet()} testID="exp-sheet">
      <SheetHead title={tr(view.phase === 'ready' ? 'exp.ready' : 'exp.title')} closeLabel={tr('common.close')} onClose={() => a.closeSheet()} />
      {view.phase === 'ready' ? (
        <>
          <Txt v="body" tone={2}>{tr('exp.files', { size: view.sizeLabel ?? '' })}</Txt>
          <ShieldNote testID="exp-health">{tr('exp.health')}</ShieldNote>
          {note ? <Txt v="label" live="assertive" alert testID="exp-note">{tr(note)}</Txt> : null}
          {/* L677: share is glass, "save on the phone" is the solid one; side by side, one above the other when they do not fit */}
          <View style={env.stackPairs ? styles.stack : styles.pair}>
            <View style={env.stackPairs ? null : styles.half}><GlassButton size="cta" testID="exp-share" label={tr('exp.share')} disabled={saving !== null} onPress={() => { void save('share'); }} /></View>
            <View style={env.stackPairs ? null : styles.half}><PrimaryButton label={tr('exp.save')} busy={saving === 'save'} disabled={saving !== null} onPress={() => { void save('save'); }} /></View>
          </View>
          <Txt v="caption" tone={2}>{tr('exp.saveNote')}</Txt>
        </>
      ) : (
        <>
          {view.phase === 'failed' || note === 'exp.fail' ? <Note alert testID="exp-fail">{tr('exp.fail')}</Note> : null}
          <Txt v="body" tone={2}>
            {tr('exp.intro')}{' '}
            {unsent > 0 ? <Txt v="body" tone={2} medium>{unsent === 1 ? tr('exp.unsent1') : tr('exp.unsentN', { n: unsent })}</Txt> : null}
            {unsent > 0 ? ' ' : ''}{tr('exp.intro.list')}
          </Txt>
          <Group testID="exp-contents">
            {items.map(([h, b]) => <Row key={h} title={tr(h)} sub={b ? tr(b) : undefined} />)}
          </Group>
          {emailOn ? <Txt v="caption" tone={2}>{tr('exp.mail')}</Txt> : null}
          {note === 'exp.gone' && view.phase === 'idle' ? <Txt v="label" live="assertive" alert testID="exp-gone">{tr('exp.gone')}</Txt> : null}
          {view.phase !== 'busy' && (offline || note === 'exp.offline') ? <Note testID="exp-offline">{tr('exp.offline')}</Note> : null}
          {view.phase === 'busy'
            // L679: while it is made the sentence stands where the button was, and says the sheet may be closed.
            ? <Txt v="label" tone={2} live line={1.5} style={styles.centred} testID="exp-busy">{tr(owed ? 'exp.busyWd' : 'exp.busy')}{'\n'}{tr('exp.busyClose')}</Txt>
            // L679: offline there is nothing to start, so "close" takes the button's place
            : offline
              ? <GlassButton size="cta" testID="exp-close" label={tr('common.close')} onPress={() => a.closeSheet()} />
              : <PrimaryButton label={tr(view.phase === 'failed' ? 'exp.retry' : 'exp.go')} onPress={() => { void once.run(go); }} />}
        </>
      )}
    </Sheet>
  );
}

/** The confirmation of the export on a phone with no screen lock (SH.expauth). A deletion has its own dialog (DelDialog), never this one (UI-1142). */
export function ExpAuthDialog() {
  const tr = useT();
  const a = useActions();
  useSecureScreen();
  const kind = useApp((s) => s.session?.kind);
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<StrKey | null>(null);
  const [busy, setBusy] = useState(false);
  const alive = useAlive();
  const google = kind === 'google';
  const go = async () => {
    // UI-982: one try at a time: a second press sent the password twice, and wrong ones lock the account sooner.
    if (busy) return;
    setBusy(true);
    setErr(null);
    const opts = google ? { reauth: true } : { password: pw };
    const r = await a.exportAll(opts).catch(() => 'failed' as const);
    if (!alive.current) return;
    setBusy(false);
    if (r === 'wrong_password') setErr('del.pwWrong');
    else if (r === 'locked') setErr('del.pwLocked');
    else if (r === 'failed') setErr('exp.fail');
    else if (r === 'offline') setErr('exp.offline');
  };
  return (
    <Dialog onClose={() => a.closeSheet()} testID="expauth">
      <Txt v="voiceS">{tr('expauth.title')}</Txt>
      <Txt v="body" tone={2}>{tr(google ? 'expauth.google' : 'expauth.pw')}</Txt>
      {google ? null : <Field label={tr('expauth.password')} value={pw} onChangeText={setPw} secure testID="expauth-password" error={err ? tr(err) : null} />}
      {google && err ? <Txt v="label" live="assertive" alert>{tr(err)}</Txt> : null}
      {google ? (
        <>
          {busy ? <Txt v="caption" tone={2} live style={styles.centred}>{tr('si.google.busy')}…</Txt> : null}
          {/* Google's image keeps its size, so cancel takes what is left of the row, or a row of its own where that is too little. */}
          <View style={styles.beside}>
            <GlassButton size="cta" label={tr('common.cancel')} onPress={() => a.closeSheet()} style={styles.rest} />
            <GoogleButton testID="expauth-google" hint={tr('expauth.title')} busy={busy} onPress={() => { void go(); }} />
          </View>
        </>
      ) : (
        <View style={{ flexDirection: 'row', gap: space.s12 }}>
          <GlassButton label={tr('common.cancel')} onPress={() => a.closeSheet()} style={{ flex: 1 }} />
          <View style={{ flex: 1 }}><PrimaryButton label={tr('expauth.ok')} busy={busy} disabled={pw.length === 0} onPress={() => { void go(); }} /></View>
        </View>
      )}
    </Dialog>
  );
}

const styles = StyleSheet.create({
  shieldNote: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s12, paddingVertical: space.s12, paddingHorizontal: NOTE_PAD_X_DP },
  shieldText: { flex: 1 },
  pair: { flexDirection: 'row', gap: space.s12 - space.s2 },
  stack: { gap: space.s12 - space.s2 },
  half: { flex: 1 },
  beside: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: space.s12 - space.s2 },
  rest: { flexGrow: 1 },
  centred: { textAlign: 'center' },
});

/** Sharing a moment (SH.share, SH.photodeny) is drawn by the share lane's sheet; the store opens it as {kind:'share'}. */
export { ShareMoment as ShareSheet } from './share/ShareMoment';
