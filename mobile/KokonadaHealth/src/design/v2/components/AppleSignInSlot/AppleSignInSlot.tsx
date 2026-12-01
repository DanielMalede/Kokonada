// AppleSignInSlot (F10 group G; P11 §I: "0 nodes on Android"): the place an Apple sign-in button takes once iOS is built
// again. iOS is frozen (no Mac), so this is a reserved slot only.
//
//   · Android: it renders nothing at all, in the lab too.
//   · Elsewhere: a reservedPlace (ReservedSlot), a target.min tall. Nothing in an app build; an inert outline with the
//     caller's lab tag in the lab. Never a button, a label, an image or an action: the button, Apple's own and at least as
//     prominent as Google's (Google's rule 3, README), arrives with the iOS build and its own review.

import React from 'react';
import { Platform } from 'react-native';
import { ReservedSlot } from '../ReservedSlot/ReservedSlot.tsx';
import { useTokens } from '../../tokens/useTokens.ts';

export interface AppleSignInSlotProps {
  /** The lab's marker ("RESERVED · not final"). */
  readonly tag?: string;
  readonly testID?: string;
}

export function AppleSignInSlot(props: AppleSignInSlotProps) {
  if (Platform.OS === 'android') return null;
  return <Reserved {...props} />;
}

function Reserved({ tag, testID = 'appleSignInSlot' }: AppleSignInSlotProps) {
  const tokens = useTokens();
  return <ReservedSlot kind="reservedPlace" id="appleSignIn" minHeight={tokens.base.target.min} tag={tag} testID={testID} />;
}
