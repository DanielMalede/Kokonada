// The styles sheet (prototype SH.genres, line 1281): up to three styles to hear more of and up to three to leave out, from the
// next set on, until changed. A style in one list is unavailable in the other, and once three are chosen the rest wait (the
// prototype dims them and says "בחרת 3"). Each press is one whole-document edit of the next plan (planDraft.toggleLike /
// toggleNo, written with If-Match through `editPlan`); nothing is kept on the phone. The sentence that says where the styles go
// is the prototype's, word for word (legal-surface copy; owner class (c) before a merge).
import React, { useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { PrimaryButton, Sheet } from '../../../app/ui/primitives';
import { PGText } from '../../../design/pg/components/PGText';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { selectionLook } from '../../../design/pg/components/Selection';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { space } from '../../../app/theme/pebble';
import { MAX_STYLES, toggleLike, toggleNo } from '../../../state/v3/planDraft';
import type { NextPlan, StyleKey } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';
import { Card, CardTitle, CheckGlyph, NoGlyph, Para, SheetHead } from './kit';

export const STYLE_KEYS: StyleKey[] = ['pop', 'rock', 'indie', 'elec', 'hiphop', 'rnb', 'jazz', 'class', 'amb', 'folk', 'isr', 'mizr', 'latin', 'metal', 'world'];

/** One chip of a style (`.chip`, 48 high): a ring and a drawn tick when chosen; the "not these" list draws a crossed circle, at half strength when not chosen. Unavailable: 40%. */
function StyleChip({ id, label, chosen, unavailable, no, onPress }: { id: string; label: string; chosen: boolean; unavailable: boolean; no?: boolean; onPress: () => void }) {
  const { t } = usePG();
  const look = selectionLook(t, 'chip', chosen);
  return (
    <Pressable48 testID={id} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: chosen, disabled: unavailable }}
      onPress={unavailable ? () => undefined : onPress}
      visualStyle={[{ minHeight: 48, paddingHorizontal: 12, borderRadius: 99, justifyContent: 'center', opacity: unavailable ? 0.4 : 1 }, look]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {chosen && !no ? <CheckGlyph testID={`${id}.mark`} /> : null}
        {no ? <View style={{ opacity: chosen ? 1 : 0.5 }}><NoGlyph testID={`${id}.mark`} /></View> : null}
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
  like: readonly StyleKey[]; no: readonly StyleKey[]; disabled: boolean; failed: boolean;
  onLike: (k: StyleKey) => void; onNo: (k: StyleKey) => void; onClose: () => void;
};

export function GenresView({ like, no, disabled, failed, onLike, onNo, onClose }: GenresViewProps) {
  const tr = useT();
  const list = (act: 'like' | 'no') => {
    const mine = act === 'like' ? like : no;
    const other = act === 'like' ? no : like;
    const full = mine.length >= MAX_STYLES;
    return (
      <View testID={`genres-${act}-chips`} accessibilityRole="none" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {STYLE_KEYS.map((k) => (
          <StyleChip key={k} id={`genre-${act}.${k}`} no={act === 'no'} label={tr(`style.${k}` as StrKey)} chosen={mine.includes(k)}
            unavailable={disabled || other.includes(k) || (full && !mine.includes(k))} onPress={() => (act === 'like' ? onLike(k) : onNo(k))} />
        ))}
      </View>
    );
  };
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
        {like.length >= MAX_STYLES ? <Para size={12} tone={3} live>{tr('genres.full')}</Para> : null}
      </Card>
      <Card testID="genres-no">
        <CardTitle>{tr('genres.no')}</CardTitle>
        {list('no')}
        {no.length >= MAX_STYLES ? <Para size={12} tone={3} live>{tr('genres.full')}</Para> : null}
      </Card>
      <Para size={12} tone={3} line={1.5} testID="genres-disclosure" style={{ marginBottom: space.s4 }}>{tr('genres.disclosure')}</Para>
    </Sheet>
  );
}

/** The sheet over the music settings, wired to the next plan. */
export function GenresSheet({ onClose }: { onClose: () => void }) {
  const a = useActions();
  const { plan, online } = useApp(useShallow((s) => ({ plan: s.nextPlan, online: s.online })));
  const [failed, setFailed] = useState(false);
  const edit = async (fn: (p: NextPlan) => NextPlan) => { const r = await a.editPlan(fn); setFailed(r !== 'ok'); };
  return (
    <GenresView like={plan?.persistent.styles ?? []} no={plan?.persistent.excludeStyles ?? []} disabled={!online || !plan} failed={failed}
      onLike={(k) => { void edit((p) => toggleLike(p, k)); }} onNo={(k) => { void edit((p) => toggleNo(p, k)); }} onClose={onClose} />
  );
}
