// P9 export and sharing (SH.exp, SH.expauth, SH.share, SH.photodeny). The export needs a connection and the phone's
// own confirmation (screen lock, or a password / Google when there is none; a code from the email first on a new
// phone), and sends a mail on every export. Nothing is saved on the phone when the connection drops. The share card
// carries only the colour, the points and, if chosen, the word and the date: never heart rate, body data or tracks.
import React, { useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, PrimaryButton, QuietButton, Sheet, Txt, SheetHead } from '../../../app/ui/primitives';
import { CheckRow, Dialog, Field } from '../../../app/ui/forms';

import { MomentPebble } from '../../../app/ui/Pebble';
import { pebbleFace } from '../../../state/v3/pebbleFace';
import type { StrKey } from '../../../i18n/v3/t';
import { space } from '../../../app/theme/pebble';

const ITEMS: Array<[StrKey, StrKey]> = [
  ['exp.i.account', 'exp.i.account.sub'], ['exp.i.consents', 'exp.i.consents.sub'], ['exp.i.moments', 'exp.i.moments.sub'],
  ['exp.i.feedback', 'exp.i.feedback.sub'], ['exp.i.learned', 'exp.i.learned.sub'], ['exp.i.music', 'exp.i.music.sub'],
  ['exp.i.tracks', 'exp.i.tracks.sub'], ['exp.i.body', 'exp.i.body.sub'], ['exp.i.inferred', 'exp.i.inferred.sub'],
  ['exp.i.devices', 'exp.i.devices.sub'],
];

export function ExpSheet() {
  const tr = useT();
  const a = useActions();
  const { view, online, serverDown, unsent } = useApp(useShallow((s) => ({ view: s.exportView, online: s.online, serverDown: s.serverDown, unsent: s.pendingMoments.length })));
  const [note, setNote] = useState<StrKey | null>(null);
  const offline = !online || serverDown;

  const go = async () => {
    setNote(null);
    const r = await a.exportAll();
    if (r === 'reauth_needed') a.openSheet({ kind: 'expauth', then: 'export' });
    else if (r === 'offline') setNote('exp.offline');
  };
  const save = async (how: 'save' | 'share') => {
    const r = await (how === 'save' ? a.saveExport() : a.shareExport());
    if (r === 'unsupported') setNote('exp.noSave');
    else if (r === 'ok') setNote(null); // the store closes the sheet and says where it was saved; 'no_space' is its toast
  };

  return (
    <Sheet onClose={() => { if (view.phase !== 'busy') a.closeSheet(); }} testID="exp-sheet">
      <SheetHead title={tr(view.phase === 'ready' ? 'exp.ready' : 'exp.title')} closeLabel={tr('common.close')} onClose={() => { if (view.phase !== 'busy') a.closeSheet(); }} />
      {view.phase === 'ready' ? (
        <>
          <Txt v="body" tone={2}>{tr('exp.files', { size: view.sizeLabel ?? '' })}</Txt>
          <Txt v="body" tone={2}>{tr('exp.health')}</Txt>
          <Txt v="caption" tone={2}>{tr('exp.saveNote')}</Txt>
          {note ? <Txt v="label" live testID="exp-note">{tr(note)}</Txt> : null}
          <PrimaryButton label={tr('exp.share')} onPress={() => { void save('share'); }} />
          <GlassButton label={tr('exp.save')} onPress={() => { void save('save'); }} />
        </>
      ) : (
        <>
          <Txt v="body" tone={2}>{tr('exp.intro')}</Txt>
          {ITEMS.map(([h, b]) => (
            <View key={h} style={{ gap: space.s2 }}>
              <Txt v="label" bold>{tr(h)}</Txt>
              <Txt v="caption" tone={2}>{tr(b)}</Txt>
            </View>
          ))}
          <Txt v="caption" tone={2}>{tr('exp.mail')}</Txt>
          {unsent > 0 ? <Txt v="caption" tone={2}>{unsent === 1 ? tr('exp.unsent1') : tr('exp.unsentN', { n: unsent })}</Txt> : null}
          {view.phase === 'busy' ? <Txt v="label" live testID="exp-busy">{tr('exp.busy')}</Txt> : null}
          {view.phase === 'failed' ? <Txt v="label" live testID="exp-fail">{tr('exp.fail')}</Txt> : null}
          {offline || note === 'exp.offline' ? <Txt v="label" live testID="exp-offline">{tr('exp.offline')}</Txt> : null}
          <PrimaryButton label={tr(view.phase === 'failed' ? 'exp.retry' : 'exp.go')} busy={view.phase === 'busy'} disabled={offline} onPress={() => { void go(); }} />
        </>
      )}
    </Sheet>
  );
}

export function ExpAuthDialog({ then }: { then: 'export' | 'delete' }) {
  const tr = useT();
  const a = useActions();
  const kind = useApp((s) => s.session?.kind);
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<StrKey | null>(null);
  const google = kind === 'google';
  const go = async () => {
    setErr(null);
    const opts = google ? { reauth: true } : { password: pw };
    const r = then === 'export' ? await a.exportAll(opts) : await a.deleteAccount(opts);
    if (r === 'wrong_password') setErr('del.pwWrong');
    else if (r === 'locked') setErr('del.pwLocked');
    else if (r === 'failed') setErr('exp.fail');
    else if (r === 'ready') a.closeSheet();
  };
  return (
    <Dialog onClose={() => a.closeSheet()} testID="expauth">
      <Txt v="voiceS">{tr(then === 'export' ? 'expauth.title' : 'expauth.deleteTitle')}</Txt>
      <Txt v="body" tone={2}>{tr(google ? 'expauth.google' : 'expauth.pw')}</Txt>
      {google ? null : <Field label={tr('expauth.password')} value={pw} onChangeText={setPw} secure testID="expauth-password" error={err ? tr(err) : null} />}
      {google && err ? <Txt v="label" live>{tr(err)}</Txt> : null}
      <View style={{ flexDirection: 'row', gap: space.s12 }}>
        <GlassButton label={tr('common.cancel')} onPress={() => a.closeSheet()} style={{ flex: 1 }} />
        <PrimaryButton label={tr(google ? 'expauth.google.go' : 'expauth.ok')} disabled={!google && pw.length === 0} onPress={() => { void go(); }} />
      </View>
    </Dialog>
  );
}

function dateLabel(iso: string | undefined, lang: 'he' | 'en'): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function ShareSheet({ momentId }: { momentId: string }) {
  const tr = useT();
  const a = useActions();
  const { moment, lang } = useApp(useShallow((s) => ({ moment: s.moments.items.find((m) => m.momentId === momentId) ?? null, lang: s.lang })));
  const [word, setWord] = useState(false);
  const [date, setDate] = useState(false);
  const [note, setNote] = useState<StrKey | null>(null);

  if (!moment) {
    return (
      <Sheet onClose={() => a.closeSheet()} testID="share-sheet">
        <Txt v="voiceS">{tr('share.gone')}</Txt>
        <QuietButton label={tr('common.close')} onPress={() => a.closeSheet()} />
      </Sheet>
    );
  }
  const face = pebbleFace({ taps: moment.taps, bodyState: null, afterMode: false });
  const wordText = moment.taps.length && face.kind === 'mood' ? tr(`mood.${face.anchor}` as StrKey) : '';
  const act = async (how: 'save' | 'share') => {
    const r = await a.shareMoment(momentId, how, { word, date });
    setNote(r === 'unsupported' ? 'share.noSave' : null);
  };
  return (
    <Sheet onClose={() => a.closeSheet()} testID="share-sheet">
      <Txt v="voiceS">{tr('share.title')}</Txt>
      <View accessibilityLabel={tr('share.preview')} testID="share-preview" style={{ alignItems: 'center', gap: space.s8 }}>
        <MomentPebble taps={moment.taps} size={96} />
        {word && wordText ? <Txt v="voiceS" testID="share-word">{wordText}</Txt> : null}
        {date ? <Txt v="caption" tone={2} testID="share-date">{dateLabel(moment.createdAt, lang)}</Txt> : null}
      </View>
      <Txt v="caption" tone={2}>{tr('share.sub')}</Txt>
      <Txt v="caption" tone={2}>{tr('share.privacy')}</Txt>
      {wordText ? <CheckRow label={tr('share.word')} checked={word} onChange={setWord}><View><Txt v="label">{tr('share.word')}</Txt><Txt v="caption" tone={2}>{tr('share.word.sub', { word: wordText })}</Txt></View></CheckRow> : null}
      <CheckRow label={tr('share.date')} checked={date} onChange={setDate}><View><Txt v="label">{tr('share.date')}</Txt><Txt v="caption" tone={2}>{tr('share.date.sub')}</Txt></View></CheckRow>
      {note ? <Txt v="label" live testID="share-note">{tr(note)}</Txt> : null}
      <PrimaryButton label={tr('share.save')} onPress={() => { void act('save'); }} />
      <GlassButton label={tr('share.go')} onPress={() => { void act('share'); }} />
      <QuietButton label={tr('share.back')} onPress={() => a.openSheet({ kind: 'moment', momentId })} />
    </Sheet>
  );
}

export function PhotoDenyDialog({ momentId }: { momentId: string }) {
  const tr = useT();
  const a = useActions();
  return (
    <Dialog onClose={() => a.closeSheet()} testID="photodeny">
      <Txt v="voiceS">{tr('photodeny.title')}</Txt>
      <Txt v="body" tone={2}>{tr('photodeny.body')}</Txt>
      <PrimaryButton label={tr('photodeny.share')} onPress={() => { void a.shareMoment(momentId, 'share', { word: false, date: false }).then(() => a.closeSheet()); }} />
      <GlassButton label={tr('photodeny.settings')} onPress={() => { void a.openPhoneSettings(); }} />
      <QuietButton label={tr('photodeny.back')} onPress={() => a.openSheet({ kind: 'share', momentId })} />
    </Dialog>
  );
}
