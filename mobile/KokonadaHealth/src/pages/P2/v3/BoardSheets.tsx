// The board's sheets (P2): the list alternative to the plate (always available, layout.plate), the context
// (closed keys, a second tap clears; DEC-215) and the next set's plan (DEC-209): edits are a local draft until
// "לשמור לסט הבא", which PUTs the whole document with If-Match; the playing set never changes.
import React, { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useAppStore, useActions, useT } from '../../../app/AppContext';
import { GlassButton, IconButton, PrimaryButton, QuietButton, Sheet, Txt, useUi } from '../../../app/ui/primitives';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { TEXT_AREA_WASH } from '../../../design/pg/components/paint';
import { DirectionGlyph } from '../../../design/pg/components/PGGlyph';
import { RadioMark, Row, RowGroup, ToggleRow } from '../../../design/pg/components/Rows';
import { Segmented } from '../../../design/pg/components/Selection';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { PGText } from '../../../design/pg/components/PGText';
import { HIT_DP, LARGE_TEXT, WEIGHT_MEDIUM } from '../../../design/pg/components/metrics';
import { moodPalette } from '../../../design/pg/color/mood';
import { rgbaString } from '../../../design/pg/color/colour';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { MOOD_ANCHORS } from '../../../state/v3/pebbleFace';
import { PICK_COLUMNS, PICK_DOT, PICK_RING, PICK_TILE_MIN } from './boardMetrics';
import { TOGGLE_RADIUS } from '../../../state/v3/plate';
import { openKind } from '../../../state/v3/openSheet';
import { MAX_STYLES, toggleNoLearn, toggleOneShotStyle, withDir, withSetLen } from '../../../state/v3/planDraft';
import type { ContextKey, NextPlan, PlanDir, SetLenMin, StyleKey } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';
import { radius, rgba, space, spacing, stroke, type as typeScale } from '../../../app/theme/pebble';

const CONTEXTS: ContextKey[] = ['resting', 'walking', 'running', 'workout', 'commuting'];
const LENS: SetLenMin[] = [20, 40, 60];
const DIRS: PlanDir[] = ['auto', 'stay', 'down', 'up'];
const STYLES: StyleKey[] = ['pop', 'rock', 'indie', 'elec', 'hiphop', 'rnb', 'jazz', 'class', 'amb', 'folk', 'isr', 'mizr', 'latin', 'metal', 'world'];

/** The list's dots are coloured as a fresh mood (palAt(x, y, .85) :660). */
const PICK_RECENCY = 0.85;
/** From large text the list is two columns (:211 .fsL), so no word is cut in itself (A11Y-06, UI-1122). */
const LARGE_COLUMNS = 2;
/** The list's sixteen moods: the board's centre ("balance") is a point between them, never a tile (PICKL :335 filters it out). */
export const PICK_MOODS = MOOD_ANCHORS.filter(([x, y]) => x !== 0 || y !== 0);
const pickRows = (cols: number) => Array.from({ length: Math.ceil(PICK_MOODS.length / cols) }, (_, i) => PICK_MOODS.slice(i * cols, (i + 1) * cols));

/** One mood of the list (:660): a glass tile, its 16 dp dot in the mood's own colours over its name; chosen, ringed 2 dp. */
function PickTile({ id, label, on, x, y, onPress }: { id: string; label: string; on: boolean; x: number; y: number; onPress: () => void }) {
  const { theme, t } = usePG();
  const p = moodPalette(x, y, PICK_RECENCY, theme);
  return (
    <Pressable48 testID={`pick-tile.${id}`} visualTestID={`pick-face.${id}`} accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress}
      glassRadius={PEBBLE.radius.input} style={styles.pickCell}
      visualStyle={[styles.pickFace, on ? { borderWidth: PICK_RING, borderColor: rgbaString(t.text[1]) } : null]}>
      <View testID={`pick-dot.${id}`} style={[styles.pickDot, { experimental_backgroundImage: `radial-gradient(circle at 30% 30%, ${p.a}, ${p.p} 55%, ${p.s})` }]} />
      <PGText step="label" weight={WEIGHT_MEDIUM} style={styles.centre}>{label}</PGText>
    </Pressable48>
  );
}

export function PickSheet() {
  const tr = useT();
  const a = useActions();
  const { rtl } = useUi();
  const taps = useApp((s) => s.taps);
  const { fontScale } = usePG();
  const rowsOf = pickRows(fontScale >= LARGE_TEXT ? LARGE_COLUMNS : PICK_COLUMNS);
  return (
    <Sheet onClose={() => a.closeSheet()} testID="pick-sheet" title={tr('pick.title')} closeLabel={tr('common.close')}
      actions={<PrimaryButton label={tr('common.done')} onPress={() => a.closeSheet()} />}>
      <Txt v="label" tone={2}>{tr('pick.sub')}</Txt>
      <Txt v="caption" tone={2} style={styles.centre}>{`↑ ${tr('rim.up')}`}</Txt>
      {/* :660: the board's own axes, so the grid stands left to right in both languages: most energy on top, pleasant at the right. */}
      <View testID="pick-grid" style={styles.pickGrid}>
        {rowsOf.map((row, i) => (
          <View key={i} testID={`pick-row.${i}`} style={styles.pickRow}>
            {row.map(([x, y, key]) => (
              <PickTile key={key} id={key} label={tr(`mood.${key}` as StrKey)}
                on={taps.some((t) => Math.hypot(t.x - x, t.y - y) < TOGGLE_RADIUS)} x={x} y={y} onPress={() => a.pickTap({ x, y })} />
            ))}
          </View>
        ))}
      </View>
      <View style={[styles.pickAxis, { flexDirection: rtl ? 'row' : 'row-reverse' }]}>
        <Txt v="caption" tone={2}>{tr('rim.right')}</Txt>
        <Txt v="caption" tone={2}>{`↓ ${tr('rim.down')}`}</Txt>
        <Txt v="caption" tone={2}>{tr('rim.left')}</Txt>
      </View>
    </Sheet>
  );
}

export function ContextSheet() {
  const tr = useT();
  const a = useActions();
  const ctx = useApp((s) => s.contextKey);
  const granted = useApp((s) => !!s.grantId);
  return (
    <Sheet onClose={() => a.closeSheet()} testID="context-sheet" closeLabel={tr('common.close')}
      head={(
        // SH.context :635: "הקשר" in the voice, "· לא חובה" after it at 16 in the third tone, the cross at the end (UI-1145).
        <View style={styles.head}>
          <PGText step="voice.s" accessibilityRole="header" style={styles.headTitle}>
            {`${tr('context.title')} `}<PGText testID="context-optional" step="body" tone={3}>{tr('session.contextOptional')}</PGText>
          </PGText>
          <IconButton icon="close" accessibilityLabel={tr('common.close')} onPress={() => a.closeSheet()} testID="sheet-close" />
        </View>
      )}
      actions={<PrimaryButton label={tr('common.done')} onPress={() => a.closeSheet()} />}>
      <Txt v="label" tone={2}>{tr('context.sub')}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.chip.gap }}>
        {CONTEXTS.map((k) => (
          <GlassButton key={k} label={tr(`ctx.${k}` as StrKey)} selected={ctx === k} onPress={() => a.setContext(ctx === k ? null : k)} />
        ))}
      </View>
      {granted ? <OwnWords /> : (
        // A .tile (:58, :637): radius 20, 13 by 15 inside; its link underlined (.link :114) (UI-1004).
        <GlassPanel usage="tiles" radius={radius.tile} testID="words-closed" style={{ paddingVertical: TILE_PAD_Y, paddingHorizontal: TILE_PAD_X, gap: space.s2 }}>
          <Txt v="label" medium>{tr('words.label')}</Txt>
          <Txt v="label" tone={2}>{tr('words.closed')}</Txt>
          <QuietButton underline testID="words-consent" label={tr('words.openConsent')} onPress={() => a.openConsent('session')} />
        </GlassPanel>
      )}
    </Sheet>
  );
}

/** One's own words (:637): kept by the store on this phone only, encrypted, and never sent (DEC-215). */
const WORDS_MAX = 500;
const WORDS_RADIUS = 16;
/** .tile padding (:58), from the tokens. */
const TILE_PAD_Y = PEBBLE.spacing.tile.padYDp;
const TILE_PAD_X = PEBBLE.spacing.tile.padXDp;
/** The text area (prototype textarea, :88): flat, white at 6%, a hairline, padding 12/14, 84 high. */
const WORDS_BOX = { height: 84, padY: 12, padX: 14 } as const;
function OwnWords() {
  const tr = useT();
  const a = useActions();
  const { c, rtl } = useUi();
  const words = useApp((s) => s.ownWords.read());
  return (
    <View style={{ gap: space.s4 }}>
      <Txt v="label" tone={2}>{tr('words.label')}</Txt>
      <View testID="context-words-box" style={{ height: WORDS_BOX.height, borderRadius: WORDS_RADIUS, borderWidth: stroke.hairline, borderColor: rgba(c.hairline), backgroundColor: TEXT_AREA_WASH }}>
        <TextInput testID="context-words" accessibilityLabel={tr('words.label')} value={words} onChangeText={(v) => a.setOwnWords(v)}
          maxLength={WORDS_MAX} multiline placeholder={tr('words.placeholder')} importantForAutofill="no" textAlignVertical="top"
          placeholderTextColor={rgba(c.text3)} style={{ flex: 1, paddingVertical: WORDS_BOX.padY, paddingHorizontal: WORDS_BOX.padX, fontSize: typeScale.body, color: rgba(c.text1), writingDirection: rtl ? 'rtl' : 'ltr', textAlign: rtl ? 'right' : 'left' }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.s8 }}>
        <Txt v="caption" tone={3} style={{ flex: 1 }}>{tr('words.kept')}</Txt>
        <Txt v="caption" tone={3}>{tr('words.count', { n: words.length })}</Txt>
      </View>
    </View>
  );
}

export function SetPlanSheet() {
  const tr = useT();
  const a = useActions();
  const store = useAppStore();
  const { nextPlan } = useApp(useShallow((s) => ({ nextPlan: s.nextPlan })));
  const [draft, setDraft] = useState<NextPlan | null>(nextPlan);
  const [saving, setSaving] = useState(false);
  // Designer must-fix 4: a save the server did not take is said so, on the sheet itself.
  const [failed, setFailed] = useState<'error' | 'conflict' | null>(null);
  // One save per frame (UI-992): two taps before "busy" drew wrote the plan twice; a save that threw left it busy, unsaid.
  const inFlight = useRef(false);
  if (!draft) return null;
  const one = draft.oneShot.styles;
  const excluded = draft.persistent.excludeStyles;
  // GCHIPS :1232, :1290: with three chosen the rest are disabled, and the sheet says why (UI-1146).
  const full = (one?.length ?? 0) >= MAX_STYLES;

  const save = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    const r = await a.editPlan((p) => ({ ...draft, planVersion: p.planVersion })).catch(() => 'error' as const);
    inFlight.current = false;
    setSaving(false);
    // The answer may come after this sheet was closed, and another opened: it closes only its own, and a failure nobody can see on
    // the sheet is said by a toast instead (C-9).
    if (openKind(store.getState()) !== 'setplan') {
      if (r !== 'ok') a.showToast(r === 'conflict' ? 'plan.conflict' : 'plan.notSaved');
      return;
    }
    setFailed(r === 'ok' ? null : r);
    if (r === 'ok') a.closeSheet();
  };

  return (
    <Sheet onClose={() => a.closeSheet()} testID="setplan-sheet" title={tr('plan.title')} closeLabel={tr('common.close')} actions={<>{failed ? <Txt v="caption" live>{tr(failed === 'conflict' ? 'plan.conflict' : 'plan.notSaved')}</Txt> : null}<PrimaryButton label={tr('plan.save')} busy={saving} onPress={() => { void save(); }} /></>}>
      <Txt v="label" tone={2}>{tr('plan.length')}</Txt>
      {/* :1288: the length is one glass track of three (seg3). */}
      <Segmented
        testID="plan-length"
        accessibilityLabel={tr('plan.length')}
        items={LENS.map((m) => ({ id: String(m), label: tr('plan.minutes', { m }) }))}
        value={String(draft.persistent.setLenMin)}
        onChange={(id) => setDraft(withSetLen(draft, Number(id) as SetLenMin))}
      />
      <Txt v="label" tone={2}>{tr('plan.where')}</Txt>
      <Txt v="caption" tone={2}>{tr('plan.line')}</Txt>
      {/* :1289: one row per direction, its name and line, the line it draws and the ring of a choice of one. */}
      <View accessibilityRole="radiogroup" accessibilityLabel={tr('plan.where')}>
        <RowGroup>
          {DIRS.map((d) => {
            const on = draft.persistent.dir === d;
            return (
              <Row key={d} title={tr(`dir.${d}` as StrKey)} sub={tr(`dir.${d}.sub` as StrKey)} onPress={() => setDraft(withDir(draft, d))}
                accessibilityRole="radio" accessibilityState={{ checked: on }}
                trailing={<View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s8 }}><DirectionGlyph name={d} /><RadioMark on={on} /></View>} />
            );
          })}
        </RowGroup>
      </View>
      <Txt v="label" tone={2}>{tr('plan.styles')}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.chip.gap }}>
        <GlassButton label={tr('plan.asSettings')} selected={one === null} onPress={() => setDraft({ ...draft, oneShot: { ...draft.oneShot, styles: null } })} />
        {STYLES.map((k) => {
          const on = !!one?.includes(k);
          // A style left out in the settings is drawn, dimmed and disabled (:1290), not hidden.
          return <GlassButton key={k} multi label={tr(`style.${k}` as StrKey)} selected={on} disabled={excluded.includes(k) || (full && !on)} onPress={() => setDraft(toggleOneShotStyle(draft, k))} />;
        })}
      </View>
      {full ? <Txt v="caption" tone={3} live>{tr('genres.full')}</Txt> : null}
      {excluded.length ? <Txt v="caption" tone={3}>{tr('plan.excludedNote')}</Txt> : null}
      <Txt v="caption" tone={2}>{tr('plan.oneShotNote')}</Txt>
      <RowGroup>
        <ToggleRow testID="plan-nolearn" title={tr('plan.noLearn')} sub={tr('plan.noLearnNote')} value={draft.oneShot.noLearn} onChange={() => setDraft(toggleNoLearn(draft))} />
      </RowGroup>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: HIT_DP },
  headTitle: { flex: 1, textAlign: 'left' },
  centre: { textAlign: 'center' },
  pickGrid: { direction: 'ltr', gap: space.s8 },
  pickRow: { flexDirection: 'row', gap: space.s8 },
  pickCell: { flex: 1 },
  pickFace: { minHeight: PICK_TILE_MIN, borderRadius: PEBBLE.radius.input, alignItems: 'center', justifyContent: 'center', gap: space.s4, padding: space.s4 },
  pickDot: { width: PICK_DOT, height: PICK_DOT, borderRadius: PICK_DOT / 2 },
  pickAxis: { justifyContent: 'space-between' },
});
