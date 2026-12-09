// TextField, numeric (F10 group D; P1 A.2, the age fields).
//
//   · The field: input.fill; an input.field.keyline keyline in input.keyline; radius input.field.radius; at least
//     input.field.minHeight tall (a minimum: font 2.0 grows it) and the page's minimum width; spacing 5 (16) across.
//   · Focused: a focus.width keyline in the focus token; the padding takes up the difference, so the digits never move.
//     Invalid changes nothing here: the page's words and glyph carry the state (P1 A.2).
//   · The digits: ui.title at the direction's weight, tabular, text.primary, at the start. They are ASCII once the page
//     has normalised them (ageInput.ts), a left-to-right run in either direction.
//   · No placeholder, example or default. The number pad; the length cap, the return key and its submit are the page's.
//     Autofill, autocorrect and spell check are off.
//   · Named by its visible label (the page passes the same string). Controlled: the value is the page's, every change
//     goes to the page as typed, and nothing here keeps, logs or sends it.
//   · inputRef lets the page blur it (opening the reader blurs the focused field, P1 A.2).

import React, { useState, type ComponentRef, type Ref } from 'react';
import { I18nManager, StyleSheet, TextInput, type TextInputProps } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { textStyle, type TextScript } from '../Text/Text.tsx';

export interface TextFieldProps {
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  /** The field's visible label, resolved by the caller: its accessible name. */
  readonly label: string;
  readonly script: TextScript;
  readonly maxLength: number;
  /** The page's minimum width (the month's and the year's). */
  readonly minWidth?: number;
  readonly returnKeyType?: 'next' | 'done';
  readonly onSubmitEditing?: TextInputProps['onSubmitEditing'];
  readonly onFocus?: TextInputProps['onFocus'];
  readonly onBlur?: TextInputProps['onBlur'];
  readonly inputRef?: Ref<ComponentRef<typeof TextInput>>; // the instance type, which RN 0.88 names apart from the class
  readonly testID?: string;
}

export function TextField({ value, onChangeText, label, script, maxLength, minWidth, returnKeyType, onSubmitEditing, onFocus, onBlur, inputRef, testID = 'textField' }: TextFieldProps) {
  const tokens = useTokens();
  const { base, direction, color } = tokens;
  const [focused, setFocused] = useState(false);
  const keyline = direction.input.field.keyline;
  const border = focused ? base.focus.width : keyline;
  return (
    <TextInput
      ref={inputRef}
      testID={testID}
      value={value}
      onChangeText={onChangeText}
      accessibilityLabel={label}
      maxLength={maxLength}
      keyboardType="number-pad"
      inputMode="numeric"
      returnKeyType={returnKeyType}
      onSubmitEditing={onSubmitEditing}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      autoComplete="off"
      autoCorrect={false}
      spellCheck={false}
      importantForAutofill="no"
      selectionColor={color.selection.hex}
      cursorColor={color.text.primary.hex}
      style={[
        textStyle(tokens, 'title', script, 'primary'),
        styles.digits,
        I18nManager.isRTL ? styles.startRtl : styles.startLtr,
        {
          minHeight: base.input.field.minHeight,
          minWidth,
          paddingHorizontal: base.spacing['5'] + keyline - border,
          paddingVertical: base.spacing['0'],
          backgroundColor: color.input.fill.hex,
          borderWidth: border,
          borderColor: focused ? color.focus.hex : color.input.keyline.hex,
          borderRadius: direction.input.field.radius,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  // No textAlign here: an Android TextInput (EditText) does not flip 'left' under RTL as Text does, so the start side is
  // named at render from I18nManager.isRTL (UI-new2; P1 §A.2 "start-aligned"). The digits stay one left-to-right run.
  digits: { fontVariant: ['tabular-nums'], textAlignVertical: 'center' },
  startLtr: { textAlign: 'left' },
  startRtl: { textAlign: 'right' },
});
