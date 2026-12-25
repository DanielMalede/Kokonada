// The shared text field to a password manager and to a screen reader (UI-1156, UI-1157): what may be filled in it (F() :477
// autocomplete), what describes it (aria-describedby :477, :1166), a refusal told at once (EH :449 under role="alert"), and the
// mailed code's digits, typed on any keyboard.
import React from 'react';
import { TextInput } from 'react-native';
import { act, render, type Node } from './__fixtures__/rt';
import { Field } from '../forms';
import { UiProvider } from '../primitives';

const noop = () => undefined;
const draw = (el: React.ReactElement) => render(<UiProvider theme="night" lang="he">{el}</UiProvider>);
const input = (root: Node) => root.findByType(TextInput).props;

describe('what a password manager may fill', () => {
  it('a password is the current one unless the field says it is a new one; an e-mail when it says so; anything else is left alone', async () => {
    const now = await draw(<Field label="סיסמה" value="" onChangeText={noop} secure />);
    expect(input(now.root)).toMatchObject({ autoComplete: 'current-password', textContentType: 'password', importantForAutofill: 'yes' });
    const next = await draw(<Field label="סיסמה חדשה" value="" onChangeText={noop} secure autofill="new-password" />);
    expect(input(next.root)).toMatchObject({ autoComplete: 'new-password', textContentType: 'newPassword', importantForAutofill: 'yes' });
    const mail = await draw(<Field label="מייל" value="" onChangeText={noop} keyboard="email-address" autofill="email" />);
    expect(input(mail.root)).toMatchObject({ autoComplete: 'email', textContentType: 'emailAddress', importantForAutofill: 'yes' });
    const plain = await draw(<Field label="שם" value="" onChangeText={noop} />);
    expect(input(plain.root)).toMatchObject({ autoComplete: undefined, textContentType: undefined, importantForAutofill: 'no' });
  });
});

describe('the code from the mail', () => {
  it('asks for a one-time code on the number keyboard, and gives its owner plain digits, six at most, from any keyboard', async () => {
    const said = jest.fn();
    const { root } = await draw(<Field code label="הקוד מהמייל" value="" onChangeText={said} />);
    expect(input(root)).toMatchObject({ autoComplete: 'one-time-code', textContentType: 'oneTimeCode', importantForAutofill: 'yes', keyboardType: 'number-pad' });
    for (const typed of ['١٢٣٤٥٦', '۱۲۳۴۵۶', '123 456', '1234567']) await act(() => input(root).onChangeText(typed));
    expect(said.mock.calls.map(([v]) => v)).toEqual(['123456', '123456', '123456', '123456']);
    // A pasted "123 456" is seven characters: a limit on the box would cut its last digit before they are read.
    expect(input(root).maxLength).toBeUndefined();
  });
});

describe('what a screen reader hears', () => {
  const HINT = '6 ספרות.';
  it('the field is described by its hint and by the sentence its sheet draws under it; with neither it has no description', async () => {
    const both = await draw(<Field label="ק" value="" onChangeText={noop} hint="נשלח קוד." description={HINT} />);
    expect(input(both.root).accessibilityHint).toBe(`נשלח קוד. ${HINT}`);
    const none = await draw(<Field label="ק" value="" onChangeText={noop} />);
    expect(input(none.root).accessibilityHint).toBeUndefined();
  });
  it('a refusal describes the field in place of the hint, and is told at once as an alert', async () => {
    const { root } = await draw(<Field label="ק" value="" onChangeText={noop} hint="נשלח קוד." description={HINT} error="הקוד לא נכון." />);
    expect(input(root).accessibilityHint).toBe(`הקוד לא נכון. ${HINT}`);
    const line = root.findAll((n) => n.props.testID === 'field-error' && typeof n.type === 'string')[0];
    expect(line.props).toMatchObject({ accessibilityLiveRegion: 'assertive', accessibilityRole: 'alert' });
  });
});
