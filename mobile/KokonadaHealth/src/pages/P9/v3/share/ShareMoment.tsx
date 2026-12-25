// Sharing a moment (prototype SH.share L664-672, SH.photodeny L675). The picture on the sheet is the very PNG that is saved or
// shared, so nothing leaves the phone that was not on the screen. The word and the date are off at every opening. A phone that
// refuses to store the picture gets the denied dialog from this same component, so the choice made here is kept. The card holds
// the points and, if chosen, the mood word and the date: no moment id, heart data, track, own words or name. Nothing is logged.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useActions, useApp } from '../../../../app/AppContext';
import { space } from '../../../../app/theme/pebble';
import { Dialog } from '../../../../app/ui/forms';
import { GlassButton, PrimaryButton, QuietButton, Sheet, SheetHead, ToggleRow, Txt } from '../../../../app/ui/primitives';
import { rgbaString } from '../../../../design/pg/color/colour';
import { BORDER_DP } from '../../../../design/pg/components/metrics';
import { renderShareCard } from '../../../../design/pg/share/renderShareCard';
import { shareDateText, type ShareCard, type SharePoint } from '../../../../design/pg/share/shareCardModel';
import { usePG } from '../../../../design/pg/theme/PGProvider';
import { t, type Lang, type StrKey } from '../../../../i18n/v3/t';
import * as Share from '../../../../native/share';
import { moodAnchorOf } from '../../../../state/v3/pebbleFace';

/** What the sheet asks of the phone. The app uses PHONE; a test hands its own. */
export type ShareIo = {
  /** The PNG in base64, or null when it could not be drawn. */
  draw(card: ShareCard): Promise<string | null>;
  canSave(): boolean;
  save(png: string): Promise<Share.SaveImageResult>;
  share(png: string, title: string): Promise<Share.ShareImageResult>;
};

const PHONE: ShareIo = { draw: (card) => renderShareCard(card), canSave: Share.canSave, save: Share.saveImage, share: Share.shareImage };

export type ShareMomentSheetProps = {
  /** The moment as it is now, or null once it is gone. One without points has no picture and reads as gone. */
  moment: { readonly taps: readonly SharePoint[]; readonly createdAt: string } | null;
  lang: Lang;
  /** Back to the moment (the cross). */
  onBack: () => void;
  onClose: () => void;
  onOpenSettings: () => void;
  /** The picture was saved: the app says it in its toast (L807), not in a line at the end of the sheet. */
  onSaved?: () => void;
  io?: ShareIo;
};

/** null: being drawn. `png: null`: the drawing failed. `of` is the card it was drawn from. */
type Picture = { of: ShareCard; png: string | null } | null;

export function ShareMomentSheet({ moment, lang, onBack, onClose, onOpenSettings, onSaved, io = PHONE }: ShareMomentSheetProps) {
  const env = usePG();
  const tr = (key: StrKey, vars?: Record<string, string | number>) => t(key, lang, vars);
  const [word, setWord] = useState(false);
  const [date, setDate] = useState(false);
  const [picture, setPicture] = useState<Picture>(null);
  const [busy, setBusy] = useState<'save' | 'share' | null>(null);
  const [note, setNote] = useState<StrKey | null>(null);
  const [denied, setDenied] = useState(false);
  const working = useRef(false);

  // The points by their values: a list that is read again with the same points does not draw the picture again.
  const points = JSON.stringify((moment?.taps ?? []).map(({ x, y }) => ({ x, y })));
  const createdAt = moment?.createdAt ?? null;
  const card = useMemo<ShareCard | null>(() => {
    const taps = JSON.parse(points) as SharePoint[];
    if (!taps.length || createdAt === null) return null;
    return { taps, word: word ? t(`mood.${moodAnchorOf(taps)}` as StrKey, lang) : null, dateText: date ? shareDateText(createdAt, lang) : null, lang };
  }, [points, createdAt, word, date, lang]);

  useEffect(() => {
    if (!card) { setPicture(null); return undefined; }
    let current = true;
    io.draw(card).catch(() => null).then((png) => { if (current) setPicture({ of: card, png }); });
    return () => { current = false; };
  }, [card, io]);

  if (!card) {
    return (
      <Sheet onClose={onClose} testID="share-sheet">
        <Txt v="voiceS">{tr('share.gone')}</Txt>
        <Txt v="label" tone={2}>{tr('moment.goneSub')}</Txt>
        <QuietButton label={tr('common.close')} onPress={onClose} />
      </Sheet>
    );
  }

  // Only the picture of what is chosen now can be sent; the one before it may stay on the screen while the next is drawn.
  const ready = picture?.of === card ? picture.png : null;
  const drawFailed = picture?.of === card && picture.png === null;

  const send = async (how: 'save' | 'share') => {
    if (ready === null || working.current) return;
    working.current = true;
    setBusy(how);
    setNote(null);
    const asked: Promise<Share.SaveImageResult> = how === 'save' ? io.save(ready) : io.share(ready, tr('share.title'));
    const r = await asked.catch((): Share.SaveImageResult => 'failed');
    working.current = false;
    setBusy(null);
    if (r === 'denied') { setDenied(true); return; }
    if (r === 'ok') { setDenied(false); if (how === 'save') onSaved?.(); return; }
    setNote(r === 'unsupported' ? 'share.noSave' : how === 'save' ? 'share.saveFailed' : 'share.shareFailed');
  };
  const said = note ? <Txt v="label" live testID="share-note">{tr(note)}</Txt> : null;

  if (denied) {
    const back = () => { setNote(null); setDenied(false); };
    return (
      <Dialog onClose={back} testID="photodeny">
        <Txt v="voiceS">{tr('photodeny.title')}</Txt>
        <Txt v="body" tone={2}>{tr('photodeny.body')}</Txt>
        {said}
        {/* L675: all three are the same weight; "back" is the link */}
        <GlassButton size="cta" label={tr('photodeny.share')} disabled={ready === null || busy !== null} onPress={() => { void send('share'); }} />
        <GlassButton size="cta" label={tr('photodeny.settings')} onPress={onOpenSettings} />
        <QuietButton underline label={tr('photodeny.back')} onPress={back} />
      </Dialog>
    );
  }

  const anchorWord = tr(`mood.${moodAnchorOf(card.taps)}` as StrKey);
  const off = ready === null || busy !== null;
  const half = env.stackPairs ? null : styles.half;
  const uri = picture?.png ?? null;
  return (
    <Sheet
      maxFraction={0.94}
      onClose={onClose}
      testID="share-sheet"
      actions={(
        // A failure is said just above the buttons, on the bar that stays on screen (LOOK-3 17).
        <View style={styles.bar}>
          {said}
          <View style={env.stackPairs ? styles.stack : styles.pair}>
            {io.canSave() ? <View style={half}><GlassButton size="cta" testID="share-save" label={tr(busy === 'save' ? 'share.saving' : 'share.save')} disabled={off} onPress={() => { void send('save'); }} /></View> : null}
            <View style={half}><PrimaryButton label={tr('share.go')} disabled={off} onPress={() => { void send('share'); }} /></View>
          </View>
        </View>
      )}
    >
      <View>
        <SheetHead title={tr('share.title')} onClose={onBack} closeLabel={tr('share.back')} />
        <Txt v="label" tone={2}>{tr('share.sub')}</Txt>
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={[tr('share.preview'), card.word, card.dateText].filter(Boolean).join(', ')}
        accessibilityState={{ busy: ready === null && !drawFailed }}
        testID="share-preview"
        style={[styles.card, { borderColor: rgbaString(env.t.hairline) }]}
      >
        {uri === null ? null : <Image testID="share-picture" source={{ uri: `data:image/png;base64,${uri}` }} resizeMode="cover" fadeDuration={0} style={styles.picture} />}
      </View>
      {drawFailed ? <Txt v="label" live testID="share-draw-failed">{tr('share.drawFailed')}</Txt> : null}
      <ToggleRow card testID="share-word" title={tr('share.word')} sub={tr('share.word.sub', { word: anchorWord })} value={word} disabled={busy !== null} onChange={(on) => { setNote(null); setWord(on); }} />
      <ToggleRow card testID="share-date" title={tr('share.date')} sub={tr('share.date.sub')} value={date} disabled={busy !== null} onChange={(on) => { setNote(null); setDate(on); }} />
      <Txt v="caption" tone={2}>{tr('share.privacy')}</Txt>
    </Sheet>
  );
}

/** The sheet over the store: the moment is read live by its id, so one deleted meanwhile is gone and never another one. */
export function ShareMoment({ momentId, io }: { momentId: string; io?: ShareIo }) {
  const a = useActions();
  const { moment, lang } = useApp(useShallow((s) => ({ moment: s.moments.items.find((m) => m.momentId === momentId) ?? null, lang: s.lang })));
  return (
    <ShareMomentSheet
      key={momentId}
      moment={moment}
      lang={lang}
      onBack={() => a.openSheet({ kind: 'moment', momentId })}
      onClose={() => a.closeSheet()}
      onOpenSettings={() => { void a.openPhoneSettings(); }}
      onSaved={() => a.showToast('share.saved')}
      io={io}
    />
  );
}

// .scard (L175): 200 by 356, the picture's own 9:16, with the soft shadow under it.
const CARD = { width: 200, height: 356, radius: 26 };
const styles = StyleSheet.create({
  card: {
    alignSelf: 'center', width: CARD.width, height: CARD.height, borderRadius: CARD.radius, borderWidth: BORDER_DP, overflow: 'hidden',
    // the picture's shadow, the same by day and night
    boxShadow: '0 18px 50px rgba(0,0,0,0.4)',
  },
  picture: { width: '100%', height: '100%' },
  bar: { gap: space.s12 - space.s2 },
  pair: { flexDirection: 'row', gap: space.s12 - space.s2 },
  stack: { gap: space.s12 - space.s2 },
  half: { flex: 1 },
});
