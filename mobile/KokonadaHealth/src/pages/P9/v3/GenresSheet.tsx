// The styles sheet (prototype SH.genres, line 1281): up to three styles to hear more of and up to three to leave out, from the
// next set on, until changed. A style in one list is unavailable in the other, and once three are chosen the rest wait (the
// prototype dims them and says "בחרת 3"). The rows come from the store's `stylesView(nextPlan)` and each press is the store's
// `likeStyle` or `excludeStyle` (one whole-document edit of the next plan, written with If-Match); nothing is kept on the phone. The sentence that says where the styles go
// is the prototype's, word for word (legal-surface copy; owner class (c) before a merge).
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { PrimaryButton, Sheet, SheetHead, Glyph } from '../../../app/ui/primitives';
import { PGText } from '../../../design/pg/components/PGText';
import { ChosenFill } from '../../../design/pg/components/ChosenFill';
import { rgbaString } from '../../../design/pg/color/colour';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { selectionLook } from '../../../design/pg/components/Selection';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { radius, space } from '../../../app/theme/pebble';
import { CHIPS_GAP, CHIP_GAP } from './metrics';
import { MAX_STYLES, stylesView, type StyleRow } from '../../../state/v3/planDraft';
import type { NextPlan, StyleKey } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';
import { Card, CardTitle, Para } from './kit';

/** One chip of a style (`.chip`, 48 high): a ring and a drawn tick when chosen; the "not these" list draws a crossed circle, at half strength when not chosen. Unavailable: 40%. */
function StyleChip({ id, label, chosen, unavailable, no, onPress }: { id: string; label: string; chosen: boolean; unavailable: boolean; no?: boolean; onPress: () => void }) {
  const { t } = usePG();
  const look = selectionLook(t, 'chip', chosen);
  // The chosen fill is a layer of its own that fades in .2 s (prototype :116 `.chip` background-color .2s), as the shared Chip draws it; the ring is the shape's.
  const ring = { borderWidth: look.borderWidth, borderColor: look.borderColor };
  return (
    <Pressable48 testID={id} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: chosen, disabled: unavailable }}
      onPress={unavailable ? () => undefined : onPress}
      visualStyle={[{ minHeight: 48, paddingHorizontal: space.s12, borderRadius: radius.pill, justifyContent: 'center', opacity: unavailable ? 0.4 : 1 }, ring]}>
      <ChosenFill testID={`${id}.fill`} on={chosen} color={rgbaString(t.selected.chipFill)} radius={radius.pill} borderWidth={look.borderWidth} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: CHIP_GAP }}>
        {chosen && !no ? <Glyph name="check" sizeDp={16} testID={`${id}.mark`} /> : null}
        {no ? <View style={{ opacity: chosen ? 1 : 0.5 }}><Glyph name="no" sizeDp={14} testID={`${id}.mark`} /></View> : null}
        <PGText step="label" weight={look.fontWeight}>{label}</PGText>
      </View>
    </Pressable48>
  );
}

/** The names of what a list holds, for the music row's sub line ("רוק, ג׳אז · בלי מטאל"). */
export function stylesLine(plan: NextPlan | null, tr: (k: StrKey, v?: Record<string, string | number>) => string): string {
  const name = (k: StyleKey) => tr(`style.${k}` as StrKey);
  const like = plan?.persistent.styles ?? [];
  const no = plan?.persistent.excludeStyles ?? [];
  return (like.length ? like.map(name).join(', ') : tr('music.stylesAll')) + (no.length ? ` · ${tr('music.stylesNo', { n: no.map(name).join(', ') })}` : '');
}

export type GenresViewProps = {
  rows: readonly StyleRow[]; failed: boolean;
  onLike: (k: StyleKey) => void; onNo: (k: StyleKey) => void; onClose: () => void;
};

export function GenresView({ rows, failed, onLike, onNo, onClose }: GenresViewProps) {
  const tr = useT();
  const nLike = rows.filter((r) => r.liked).length;
  const nNo = rows.filter((r) => r.excluded).length;
  const list = (act: 'like' | 'no') => (
    <View testID={`genres-${act}-chips`} accessibilityRole="none" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: CHIPS_GAP }}>
      {rows.map((r) => (
        <StyleChip key={r.key} id={`genre-${act}.${r.key}`} no={act === 'no'} label={tr(`style.${r.key}` as StrKey)} chosen={act === 'like' ? r.liked : r.excluded}
          unavailable={act === 'like' ? r.likeDisabled : r.excludeDisabled} onPress={() => (act === 'like' ? onLike(r.key) : onNo(r.key))} />
      ))}
    </View>
  );
  return (
    <Sheet onClose={onClose} testID="genres-sheet" actions={<>
      {failed ? <PGText step="caption" tone={2} accessibilityLiveRegion="polite">{tr('genres.notSaved')}</PGText> : null}
      <PrimaryButton label={tr('genres.done')} onPress={onClose} />
    </>}>
      <SheetHead title={tr('genres.title')} closeLabel={tr('common.close')} onClose={onClose} />
      <Para>{tr('genres.intro')}</Para>
      <Card testID="genres-like">
        <CardTitle>{tr('genres.more')}</CardTitle>
        {list('like')}
        {nLike >= MAX_STYLES ? <Para size={12} tone={3} live>{tr('genres.full')}</Para> : null}
      </Card>
      <Card testID="genres-no">
        <CardTitle>{tr('genres.no')}</CardTitle>
        {list('no')}
        {nNo >= MAX_STYLES ? <Para size={12} tone={3} live>{tr('genres.full')}</Para> : null}
      </Card>
      <Para size={12} tone={3} line={1.5} testID="genres-disclosure" style={{ marginBottom: space.s4 }}>{tr('genres.disclosure')}</Para>
    </Sheet>
  );
}

/** The sheet the store opens ({kind:'genres'}), drawn over the music settings, on the next plan's rows. */
export function GenresSheet() {
  const a = useActions();
  const plan = useApp((s) => s.nextPlan);
  const online = useApp((s) => s.online);
  // Offline nothing is written (music.offline says so on the page), so every chip waits, whatever the plan allows.
  const rows = useMemo(() => stylesView(plan).map((r) => (online ? r : { ...r, likeDisabled: true, excludeDisabled: true })), [plan, online]);
  const [failed, setFailed] = useState(false);
  const edit = async (run: Promise<'ok' | 'conflict' | 'error'>) => { setFailed((await run) !== 'ok'); };
  return (
    <GenresView rows={rows} failed={failed}
      onLike={(k) => { void edit(a.likeStyle(k)); }} onNo={(k) => { void edit(a.excludeStyle(k)); }} onClose={() => a.closeSheet()} />
  );
}
