// RadioGroup (F10; P2 spec §2 Options item 2, E-P2-4: activity.none plus the six activities, rows 56): one choice of many.
//
//   · The radiogroup role named by the caller's title (session.activity.title), drawn above the rows in ui.label,
//     text.secondary, with the header role.
//   · One ListRow per option, in the caller's order, each the radio role with its checked state, named by its label.
//   · The mark at each row's start: an icon.m ring with a button.keyline keyline, in line.control when unselected and
//     text.primary when selected, with a text.primary dot of half the ring at its centre. Ink only, never tinted. It
//     changes at once, with no motion.
//   · Controlled: a press asks the page for that value; a press on the selected one asks nothing. Its words are the
//     caller's.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { ListRow } from '../ListRow/ListRow.tsx';
import { textAlignStyles, textStyle, type TextScript } from '../Text/Text.tsx';

export interface RadioOption<V extends string> {
  readonly value: V;
  readonly label: string;
}

export interface RadioGroupProps<V extends string> {
  readonly title: string;
  readonly options: readonly RadioOption<V>[];
  readonly value: V;
  readonly onChange: (next: V) => void;
  readonly script: TextScript;
  readonly testID?: string;
}

export function RadioGroup<V extends string>({ title, options, value, onChange, script, testID = 'radioGroup' }: RadioGroupProps<V>) {
  const tokens = useTokens();
  const ring = tokens.base.icon.m;
  const dot = ring / 2;
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={title} style={styles.column}>
      <Text testID={`${testID}.title`} accessibilityRole="header" style={[textAlignStyles.start, textStyle(tokens, 'label', script, 'secondary')]}>
        {title}
      </Text>
      {options.map((option) => {
        const checked = option.value === value;
        const mark = (
          <View
            testID={`${testID}.${option.value}.mark`}
            style={[
              styles.mark,
              { width: ring, height: ring, borderRadius: ring / 2, borderWidth: tokens.direction.button.keyline, borderColor: checked ? tokens.color.text.primary.hex : tokens.color.line.control.hex },
            ]}
          >
            {checked ? <View testID={`${testID}.${option.value}.dot`} style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: tokens.color.text.primary.hex }} /> : null}
          </View>
        );
        return (
          <ListRow
            key={option.value}
            label={option.label}
            script={script}
            leading={mark}
            accessibilityRole="radio"
            accessibilityState={{ checked }}
            onPress={() => {
              if (!checked) onChange(option.value);
            }}
            testID={`${testID}.${option.value}`}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignSelf: 'stretch' },
  mark: { alignItems: 'center', justifyContent: 'center' },
});
