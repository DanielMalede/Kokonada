// LOOK-1 finding 2 (prototype :192 body.nav3) and the e-mail form's keyboard (:196 body.kbd): with three navigation buttons the
// footers of the entry screens rise by the bar (navLift: 48 dp lifts 40), a gesture bar lifts nothing, and with the keyboard up
// the screen ends above the keyboard and the bar is under it. Both windows of the review: 384x832 and 360x640.
import React from 'react';
import { StyleSheet } from 'react-native';
import { accountMount } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { SystemInsetsContext } from '../../../../design/v2/insets/systemInsets';
import { navLift } from '../../../../design/pg/components/metrics';
import { EntryFrame } from '../entryKit';
import { OnboardingScreen } from '../../../P10/v3/OnboardingScreen';
import { AgeScreen } from '../../../P11/v3/AgeScreen';
import { BlockedScreen } from '../../../P11/v3/BlockedScreen';
import { SignInScreen } from '../../../P11/v3/SignInScreen';
import { ConnectScreen } from '../../../P6/v3/ConnectScreen';

const THREE_BUTTONS = 48;
const GESTURE = 24;
const insets = (bottom: number, keyboard = 0) => ({ top: 24, bottom, start: 0, end: 0, keyboard });

async function footerPad(el: React.ReactElement, bottom: number, keyboard = 0): Promise<number> {
  const h = await accountMount({ emailAccounts: true });
  const r = await h.mount(<SystemInsetsContext.Provider value={insets(bottom, keyboard)}>{el}</SystemInsetsContext.Provider>);
  const foot = r.root.findAll((n: any) => n.props.testID === 'screen-footer' && typeof n.type !== 'string' && n.props.contentContainerStyle)[0];
  return StyleSheet.flatten(foot.props.contentContainerStyle).paddingBottom as number;
}

describe('navLift of the bar', () => {
  it('48 lifts 40, a gesture bar nothing', () => {
    expect(navLift(THREE_BUTTONS)).toBe(40);
    expect(navLift(GESTURE)).toBe(0);
  });
});

describe('every entry footer rises with three navigation buttons', () => {
  const screens: Array<[string, () => React.ReactElement]> = [
    ['onboarding', () => <OnboardingScreen />], ['age', () => <AgeScreen />], ['blocked', () => <BlockedScreen />],
    ['sign-in', () => <SignInScreen />], ['connect', () => <ConnectScreen />],
  ];
  it.each(screens)('%s: 40 more than on a gesture phone', async (_n, make) => {
    const gesture = await footerPad(make(), GESTURE);
    const buttons = await footerPad(make(), THREE_BUTTONS);
    expect(buttons - gesture).toBe(navLift(THREE_BUTTONS));
  });
});

describe('the frame', () => {
  it('without a footer the scroll takes the lift', async () => {
    const h = await accountMount();
    const pad = async (bottom: number) => {
      const r = await h.mount(<SystemInsetsContext.Provider value={insets(bottom)}><EntryFrame testID="x"><></></EntryFrame></SystemInsetsContext.Provider>);
      const sc = r.root.findAll((n: any) => typeof n.type !== 'string' && n.props.contentContainerStyle && n.props.keyboardShouldPersistTaps)[0];
      return StyleSheet.flatten(sc.props.contentContainerStyle).paddingBottom as number;
    };
    expect((await pad(THREE_BUTTONS)) - (await pad(GESTURE))).toBe(40);
  });
  it('with the keyboard up the frame ends above it (:196 .scr bottom) and the bar adds no lift (the keyboard covers it)', async () => {
    const KEYBOARD = 290;
    const h = await accountMount();
    const r = await h.mount(<SystemInsetsContext.Provider value={insets(THREE_BUTTONS, KEYBOARD)}><EntryFrame testID="x"><></></EntryFrame></SystemInsetsContext.Provider>);
    const root = r.root.findAll((n: any) => n.props.testID === 'x' && typeof n.type === 'string')[0];
    expect(StyleSheet.flatten(root.props.style).paddingBottom).toBe(KEYBOARD);
    const sc = r.root.findAll((n: any) => typeof n.type !== 'string' && n.props.contentContainerStyle && n.props.keyboardShouldPersistTaps)[0];
    const gesturePad = StyleSheet.flatten(sc.props.contentContainerStyle).paddingBottom;
    const r2 = await h.mount(<SystemInsetsContext.Provider value={insets(GESTURE)}><EntryFrame testID="y"><></></EntryFrame></SystemInsetsContext.Provider>);
    const sc2 = r2.root.findAll((n: any) => typeof n.type !== 'string' && n.props.contentContainerStyle && n.props.keyboardShouldPersistTaps)[0];
    expect(gesturePad).toBe(StyleSheet.flatten(sc2.props.contentContainerStyle).paddingBottom);
  });
});
