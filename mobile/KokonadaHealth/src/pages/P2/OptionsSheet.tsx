// P2's Options sheet (B2 P2 spec §2 "Options sheet"; r3, E-P2-4). A Sheet that fades in place with its scrim, and
// stops at the top of the strip slot: it never covers the strip (compliance X3).
//   1. session.options.title with a close control;
//   2. session.activity.title: a RadioGroup of activity.none and the six contexts (no work or study framing);
//   3. only with a current grant and no owed withdrawal (OD-10): the note, a TextField up to 500 characters, written
//      on blur or Done;
//   4. only while Live is allowed: the Live Toggle, its label and explanation R keys (held: a reserved slot);
//   5. session.options.done.

import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../design/v2/components/Button/Button.tsx';
import { RadioGroup } from '../../design/v2/components/RadioGroup/RadioGroup.tsx';
import { ReservedSlot } from '../../design/v2/components/ReservedSlot/ReservedSlot.tsx';
import { Sheet } from '../../design/v2/components/Sheet/Sheet.tsx';
import { Text, type TextScript } from '../../design/v2/components/Text/Text.tsx';
import { TextField } from '../../design/v2/components/TextField/TextField.tsx';
import { Toggle } from '../../design/v2/components/Toggle/Toggle.tsx';
import type { MotionTier } from '../../design/v2/motion/useMotionPolicy.ts';
import { useTokens } from '../../design/v2/tokens/useTokens.ts';
import type { P2Key } from './copy/keys.ts';

/** The activity chips, in the spec's order; `none` is activity.none. */
const ACTIVITY_OPTIONS = ['none', 'running', 'walking', 'commuting', 'workout', 'resting', 'windingDown'] as const;
type ActivityOption = (typeof ACTIVITY_OPTIONS)[number];

export const NOTE_MAX_LENGTH = 500;

export interface OptionsSheetProps {
  readonly visible: boolean;
  readonly onClose: () => void;
  readonly script: TextScript;
  readonly tier: MotionTier;
  readonly text: (key: P2Key) => string;
  readonly held: (key: P2Key) => string | null;
  readonly activity: string | null;
  readonly onActivity: (id: string | null) => void;
  readonly noteRow: boolean;
  readonly note: string;
  readonly onNote: (text: string) => void;
  readonly liveRow: boolean;
  readonly live: boolean;
  readonly onLive: (on: boolean) => void;
  readonly topInset: number;
  readonly bottomInset: number;
}

export function OptionsSheet(p: OptionsSheetProps) {
  const tokens = useTokens();
  const [draft, setDraft] = useState(p.note);
  useEffect(() => { setDraft(p.note); }, [p.note, p.visible]);
  const commitNote = () => { if (p.noteRow && draft !== p.note) p.onNote(draft); };
  const done = () => { commitNote(); p.onClose(); };
  const value: ActivityOption = (ACTIVITY_OPTIONS as readonly string[]).includes(p.activity ?? 'none') ? ((p.activity ?? 'none') as ActivityOption) : 'none';
  const liveLabel = p.held('session.live.toggle');
  const liveExplain = p.held('session.live.explain');
  const gap = { height: tokens.base.spacing['5'] };
  return (
    <Sheet visible={p.visible} onClose={done} tier={p.tier} topInset={p.topInset} bottomInset={p.bottomInset} testID="p2.options">
      <View style={[styles.column, { padding: tokens.base.spacing['5'] }]}>
        <View style={styles.titleRow}>
          <View style={styles.flex}>
            <Text role="title" script={p.script} testID="p2.options.title">{p.text('session.options.title')}</Text>
          </View>
          <Button label={p.text('session.options.done')} variant="text" script={p.script} onPress={done} tier={p.tier} testID="p2.options.close" />
        </View>
        <View style={gap} />
        <RadioGroup<ActivityOption>
          title={p.text('session.activity.title')}
          options={ACTIVITY_OPTIONS.map((id) => ({ value: id, label: p.text(`activity.${id}` as P2Key) }))}
          value={value}
          onChange={(next) => p.onActivity(next === 'none' ? null : next)}
          script={p.script}
          testID="p2.options.activity"
        />
        {p.noteRow ? (
          <View testID="p2.options.note">
            <View style={gap} />
            <TextField
              value={draft}
              onChangeText={setDraft}
              label={p.text('session.note.label')}
              script={p.script}
              maxLength={NOTE_MAX_LENGTH}
              returnKeyType="done"
              onSubmitEditing={commitNote}
              onBlur={commitNote}
              testID="p2.options.note.field"
            />
            <Text role="caption" script={p.script} tone="secondary">{p.text('session.note.helper')}</Text>
          </View>
        ) : null}
        {p.liveRow ? (
          <View testID="p2.options.live">
            <View style={gap} />
            {liveLabel === null ? (
              <>
                <ReservedSlot kind="heldCopy" id="session.live.toggle" role="body" script={p.script} lines={1} lines2x={2} />
                <ReservedSlot kind="heldCopy" id="session.live.explain" role="caption" script={p.script} lines={3} lines2x={4} />
              </>
            ) : (
              <Toggle value={p.live} onChange={p.onLive} label={liveLabel} description={liveExplain ?? undefined} script={p.script} tier={p.tier} testID="p2.options.live.toggle" />
            )}
          </View>
        ) : null}
        <View style={gap} />
        <Button label={p.text('session.options.done')} variant="ink" script={p.script} onPress={done} tier={p.tier} testID="p2.options.done" />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  column: { alignSelf: 'stretch' },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
