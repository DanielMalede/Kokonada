// The board's sheets (P2): the list alternative to the plate (always available, layout.plate), the context
// (closed keys, a second tap clears; DEC-215) and the next set's plan (DEC-209): edits are a local draft until
// "לשמור לסט הבא", which PUTs the whole document with If-Match; the playing set never changes.
import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, PrimaryButton, QuietButton, Sheet, Txt, useUi } from '../../../app/ui/primitives';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { DirectionGlyph } from '../../../design/pg/components/PGGlyph';
import { RadioMark, Row, RowGroup, ToggleRow } from '../../../design/pg/components/Rows';
import { MOOD_ANCHORS } from '../../../state/v3/pebbleFace';
import { TOGGLE_RADIUS } from '../../../state/v3/plate';
import { toggleNoLearn, toggleOneShotStyle, withDir, withSetLen } from '../../../state/v3/planDraft';
import type { ContextKey, NextPlan, PlanDir, SetLenMin, StyleKey } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';
import { rgba, space, spacing, type as typeScale } from '../../../app/theme/pebble';

const CONTEXTS: ContextKey[] = ['resting', 'walking', 'running', 'workout', 'commuting'];
const LENS: SetLenMin[] = [20, 40, 60];
const DIRS: PlanDir[] = ['auto', 'stay', 'down', 'up'];
const STYLES: StyleKey[] = ['pop', 'rock', 'indie', 'elec', 'hiphop', 'rnb', 'jazz', 'class', 'amb', 'folk', 'isr', 'mizr', 'latin', 'metal', 'world'];

export function PickSheet() {
  const tr = useT();
  const a = useActions();
  const taps = useApp((s) => s.taps);
  return (
    <Sheet onClose={() => a.closeSheet()} testID="pick-sheet" title={tr('pick.title')} closeLabel={tr('common.close')}
      actions={<PrimaryButton label={tr('common.done')} onPress={() => a.closeSheet()} />}>
      <Txt v="label" tone={2}>{tr('pick.sub')}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.chip.gap }}>
        {MOOD_ANCHORS.map(([x, y, key]) => (
          <GlassButton key={key} label={tr(`mood.${key}` as StrKey)}
            selected={taps.some((t) => Math.hypot(t.x - x, t.y - y) < TOGGLE_RADIUS)} onPress={() => a.pickTap({ x, y })} />
        ))}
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
    <Sheet onClose={() => a.closeSheet()} testID="context-sheet" title={tr('context.title')} closeLabel={tr('common.close')}
      actions={<PrimaryButton label={tr('common.done')} onPress={() => a.closeSheet()} />}>
      <Txt v="label" tone={2}>{tr('context.sub')}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.chip.gap }}>
        {CONTEXTS.map((k) => (
          <GlassButton key={k} label={tr(`ctx.${k}` as StrKey)} selected={ctx === k} onPress={() => a.setContext(ctx === k ? null : k)} />
        ))}
      </View>
      {granted ? <OwnWords /> : (
        <GlassPanel usage="tiles" radius={WORDS_RADIUS} testID="words-closed" style={{ padding: space.s12, gap: space.s2 }}>
          <Txt v="label" medium>{tr('words.label')}</Txt>
          <Txt v="label" tone={2}>{tr('words.closed')}</Txt>
          <QuietButton testID="words-consent" label={tr('words.openConsent')} onPress={() => a.openConsent('session')} />
        </GlassPanel>
      )}
    </Sheet>
  );
}

/** One's own words (:637): kept by the store on this phone only, encrypted, and never sent (DEC-215). */
const WORDS_MAX = 500;
const WORDS_RADIUS = 16;
function OwnWords() {
  const tr = useT();
  const a = useActions();
  const { c, rtl } = useUi();
  const words = useApp((s) => s.ownWords.read());
  return (
    <View style={{ gap: space.s4 }}>
      <Txt v="label" tone={2}>{tr('words.label')}</Txt>
      <GlassPanel usage="tiles" radius={WORDS_RADIUS} style={{ minHeight: 96 }}>
        <TextInput testID="context-words" accessibilityLabel={tr('words.label')} value={words} onChangeText={(v) => a.setOwnWords(v)}
          maxLength={WORDS_MAX} multiline placeholder={tr('words.placeholder')} importantForAutofill="no" textAlignVertical="top"
          placeholderTextColor={rgba(c.text3)} style={{ minHeight: 96, padding: space.s12, fontSize: typeScale.body, color: rgba(c.text1), writingDirection: rtl ? 'rtl' : 'ltr', textAlign: rtl ? 'right' : 'left' }} />
      </GlassPanel>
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
  const { nextPlan } = useApp(useShallow((s) => ({ nextPlan: s.nextPlan })));
  const [draft, setDraft] = useState<NextPlan | null>(nextPlan);
  const [saving, setSaving] = useState(false);
  // Designer must-fix 4: a save the server did not take is said so, on the sheet itself.
  const [failed, setFailed] = useState<'error' | 'conflict' | null>(null);
  if (!draft) return null;
  const one = draft.oneShot.styles;

  const save = async () => {
    setSaving(true);
    const r = await a.editPlan((p) => ({ ...draft, planVersion: p.planVersion }));
    setSaving(false);
    setFailed(r === 'ok' ? null : r);
    if (r === 'ok') a.closeSheet();
  };

  return (
    <Sheet onClose={() => a.closeSheet()} testID="setplan-sheet" title={tr('plan.title')} closeLabel={tr('common.close')} actions={<>{failed ? <Txt v="caption" live>{tr(failed === 'conflict' ? 'plan.conflict' : 'plan.notSaved')}</Txt> : null}<PrimaryButton label={tr('plan.save')} busy={saving} onPress={() => { void save(); }} /></>}>
      <Txt v="label" tone={2}>{tr('plan.length')}</Txt>
      <View style={{ flexDirection: 'row', gap: spacing.chip.gap }}>
        {LENS.map((m) => <GlassButton key={m} label={tr('plan.minutes', { m })} selected={draft.persistent.setLenMin === m} onPress={() => setDraft(withSetLen(draft, m))} />)}
      </View>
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
        {STYLES.filter((k) => !draft.persistent.excludeStyles.includes(k)).map((k) => (
          <GlassButton key={k} label={tr(`style.${k}` as StrKey)} selected={!!one?.includes(k)} onPress={() => setDraft(toggleOneShotStyle(draft, k))} />
        ))}
      </View>
      <Txt v="caption" tone={2}>{tr('plan.oneShotNote')}</Txt>
      <RowGroup>
        <ToggleRow testID="plan-nolearn" title={tr('plan.noLearn')} sub={tr('plan.noLearnNote')} value={draft.oneShot.noLearn} onChange={() => setDraft(toggleNoLearn(draft))} />
      </RowGroup>
    </Sheet>
  );
}
