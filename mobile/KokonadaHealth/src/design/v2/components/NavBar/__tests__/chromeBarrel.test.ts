import * as barrel from '../../index.ts';
import { AiDisclosure, AI_DISCLOSURE_KEY } from '../../AiDisclosure/AiDisclosure.tsx';
import { AppleSignInSlot } from '../../AppleSignInSlot/AppleSignInSlot.tsx';
import { Avatar } from '../../Avatar/Avatar.tsx';
import { ConnectionBanner } from '../../ConnectionBanner/ConnectionBanner.tsx';
import { EmotionListSheet } from '../../EmotionListSheet/EmotionListSheet.tsx';
import { ErrorState } from '../../ErrorState/ErrorState.tsx';
import { GoogleSignInButton } from '../../GoogleSignInButton/GoogleSignInButton.tsx';
import { LegalLinks } from '../../LegalLinks/LegalLinks.tsx';
import { NavBar } from '../NavBar.tsx';
import { NavItem } from '../../NavItem/NavItem.tsx';
import { PagerDots } from '../../PagerDots/PagerDots.tsx';
import { Sheet } from '../../Sheet/Sheet.tsx';
import { StatusMark } from '../../StatusMark/StatusMark.tsx';
import { TopBar } from '../../TopBar/TopBar.tsx';
import { VoiceText } from '../../VoiceText/VoiceText.tsx';

// The components barrel (index.ts) is where pages import the F10 lane from. The chrome-and-legal lane (PR-F10-B1b) adds
// its fifteen components there, each the very function its own file exports, and the AI line's key with them, so a page
// binds the shared constant by name instead of typing it.

describe('the components barrel exports the chrome-and-legal lane', () => {
  it.each([
    ['NavBar', NavBar], ['NavItem', NavItem], ['TopBar', TopBar], ['Avatar', Avatar], ['ConnectionBanner', ConnectionBanner], ['StatusMark', StatusMark],
    ['ErrorState', ErrorState], ['LegalLinks', LegalLinks], ['VoiceText', VoiceText], ['AiDisclosure', AiDisclosure], ['PagerDots', PagerDots], ['Sheet', Sheet],
    ['EmotionListSheet', EmotionListSheet], ['GoogleSignInButton', GoogleSignInButton], ['AppleSignInSlot', AppleSignInSlot],
  ] as const)('%s', (name, component) => {
    expect((barrel as Record<string, unknown>)[name]).toBe(component);
  });

  it('the AI line’s key', () => {
    expect(barrel.AI_DISCLOSURE_KEY).toBe(AI_DISCLOSURE_KEY);
  });
});
