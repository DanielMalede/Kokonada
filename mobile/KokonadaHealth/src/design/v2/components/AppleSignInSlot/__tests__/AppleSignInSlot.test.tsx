import React from 'react';
import { Platform } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { LabModeProvider } from '../../ReservedSlot/labMode.tsx';
import { AppleSignInSlot } from '../AppleSignInSlot.tsx';

// AppleSignInSlot (F10 group G; P11 §I: "0 nodes on Android"): the place an Apple sign-in button will take when iOS is
// built again (iOS is frozen: no Mac). On Android it renders nothing at all. Elsewhere it is a reservedPlace: nothing in
// an app build, an inert outline in the lab, and never a button, a label or an action.

function mount(os: typeof Platform.OS, lab: boolean) {
  jest.replaceProperty(Platform, 'OS', os);
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <LabModeProvider value={lab}>
        <DirectionProvider direction="abyss" face="dark">
          <AppleSignInSlot tag="RESERVED · not final" />
        </DirectionProvider>
      </LabModeProvider>,
    );
  });
  return r;
}

afterEach(() => jest.restoreAllMocks());

describe('AppleSignInSlot', () => {
  it.each([false, true])('Android: 0 nodes, in the lab (%s) too', (lab) => {
    const r = mount('android', lab);
    expect(r.toJSON()).toBeNull();
    act(() => r.unmount());
  });

  it('iOS, an app build: nothing', () => {
    const r = mount('ios', false);
    expect(r.toJSON()).toBeNull();
    act(() => r.unmount());
  });

  it('iOS, the lab: an inert reserved outline, out of touch and TalkBack, with no role or action', () => {
    const r = mount('ios', true);
    const slot = r.root.find((n) => typeof n.type === 'string' && n.props.testID === 'appleSignInSlot');
    expect([slot.props.pointerEvents, slot.props.accessibilityElementsHidden, slot.props.accessibilityRole, slot.props.onPress]).toEqual(['none', true, undefined, undefined]);
    expect(r.root.findAll((n) => typeof n.props.onPress === 'function')).toEqual([]);
    act(() => r.unmount());
  });
});
