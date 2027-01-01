// While a screen reader is on, it is taken to the heading of a sheet or a dialog that opens and back to what opened it (A11Y-03).
import React, { useState } from 'react';
import { AccessibilityInfo, Keyboard, Text } from 'react-native';
import { LayerExitHost } from '../../../design/pg/components/layers';
import { Dialog } from '../forms';
import { GlassButton, Sheet, Txt, UiProvider } from '../primitives';
import { act, byTestId, render } from './__fixtures__/rt';

const reader = AccessibilityInfo.isScreenReaderEnabled as unknown as jest.Mock;
const sent = AccessibilityInfo.sendAccessibilityEvent as unknown as jest.Mock;
const noop = () => undefined;
type Open = 'sheet' | 'dialog' | null;
let show!: (o: Open) => void;

function Screen() {
  const [open, setOpen] = useState<Open>(null);
  show = setOpen;
  return (
    <>
      <GlassButton testID="to-sheet" label="א" onPress={() => setOpen('sheet')} />
      <GlassButton testID="to-dialog" label="ב" onPress={() => setOpen('dialog')} />
      {open === 'sheet' ? <Sheet title="כותרת" onClose={noop}><GlassButton testID="on" label="ג" onPress={() => setOpen('dialog')} /></Sheet> : null}
      {open === 'dialog' ? <Dialog onClose={noop}><Txt v="body">שורה</Txt><Txt v="voiceS">שאלה</Txt></Dialog> : null}
      <LayerExitHost />
    </>
  );
}

const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const settle = async () => { await act(async () => undefined); await wait(1500); await act(async () => undefined); };
/** Where the reader was sent, in order: a heading by its words, a control by its name. */
const places = () => sent.mock.calls.map(([node, event]) => { expect(event).toBe('focus'); return node.props.accessibilityLabel ?? node.props.children; });

describe('the screen reader', () => {
  beforeEach(() => { jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] }); reader.mockReset().mockResolvedValue(true); sent.mockReset(); });
  afterEach(() => { reader.mockReset().mockResolvedValue(false); jest.useRealTimers(); });
  const mount = () => render(<UiProvider theme="night" lang="he"><Screen /></UiProvider>);
  const press = async (r: Awaited<ReturnType<typeof mount>>, id: string) => { await act(() => byTestId(r.root, id)[0].props.onPress()); await settle(); };
  const close = async () => { await act(() => show(null)); await settle(); };

  it.each([['to-sheet', 'כותרת', 'א'], ['to-dialog', 'שאלה', 'ב']])('%s: it is taken to the first heading, once, and on closing back to the button', async (id, heading, opener) => {
    const r = await mount();
    await press(r, id);
    expect(places()).toEqual([heading]);
    await close();
    expect(places()).toEqual([heading, opener]);
  });

  it('a sheet that gives way to a dialog does not send it back in between; the dialog does, to what opened the first', async () => {
    const r = await mount();
    await press(r, 'to-sheet');
    await press(r, 'on');
    expect(places()).toEqual(['כותרת', 'שאלה']);
    await close();
    expect(places()).toEqual(['כותרת', 'שאלה', 'א']);
  });

  it('is left where it is while the keyboard is open', async () => {
    const keyboard = jest.spyOn(Keyboard, 'isVisible').mockReturnValue(true);
    const r = await mount();
    await press(r, 'to-sheet');
    await close();
    keyboard.mockRestore();
    expect(sent).not.toHaveBeenCalled();
  });

  it('is not sent to a sheet that closed before it was up', async () => {
    await mount();
    await act(() => show('sheet'));
    await close();
    expect(places()).not.toContain('כותרת');
  });

  it('that is off: nothing is moved', async () => {
    reader.mockResolvedValue(false);
    const r = await mount();
    await press(r, 'to-sheet');
    await close();
    expect(sent).not.toHaveBeenCalled();
  });
});

describe('Txt', () => {
  const roleOf = async (el: React.ReactElement) => (await render(<UiProvider theme="night" lang="he">{el}</UiProvider>)).root.findAllByType(Text)[0].props.accessibilityRole;
  it('a title in the voice is a heading; a line that speaks by itself, other text and one that says so are not', async () => {
    expect(await roleOf(<Txt v="voiceM">א</Txt>)).toBe('header');
    expect(await roleOf(<Txt v="voiceS" live>א</Txt>)).toBeUndefined();
    expect(await roleOf(<Txt v="title">א</Txt>)).toBeUndefined();
    expect(await roleOf(<Txt v="voiceS" role="text">א</Txt>)).toBeUndefined();
    expect(await roleOf(<Txt v="voiceM" live role="header">א</Txt>)).toBe('header');
  });
});
