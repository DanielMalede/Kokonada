// Android's back as the prototype's BACK decides it (:985-:994): true when the phone leaves the app (the system handles the
// press), false when the app does (the store's back closes a sheet, steps back, cancels, or goes to the screen's parent).
import { GATE_SCREENS, type AppState, type Screen } from '../../state/v3/appStore';

type SheetKind = NonNullable<AppState['sheet']>['kind'];
/** :985: these two are answered in the app only; back sends the app to the background with them still open. */
const LEAVE_WITH_SHEET: readonly SheetKind[] = ['remotewd', 'termschg'];

export type BackInput = { screen: Screen; sheet: SheetKind | null; afterMode: boolean; onbStep: number };

export function phoneLeaves({ screen, sheet, afterMode, onbStep }: BackInput): boolean {
  if (sheet !== null) return LEAVE_WITH_SHEET.includes(sheet);
  if (screen === 'session') return !afterMode; // :991, :994
  if (screen === 'onb') return onbStep === 0; // :990
  return GATE_SCREENS.includes(screen);
}
