// Where a person was when the server refused their sign-in for good (prototype L687, L767; AC-relogin): kept in memory
// only, and given back to nobody but the same account.
import type { ContextKey, Tap } from '../../net/wire';
import type { OnPhoneWords } from '../../storage/wordsStore';
import type { Screen } from './appStore';

export type ReturnPoint = {
  accountId: string; screen: Screen; taps: Tap[]; contextKey: ContextKey | null; words: OnPhoneWords;
  /** The app lock was open at that moment: the new store does not ask again. */
  unlocked: boolean;
};
