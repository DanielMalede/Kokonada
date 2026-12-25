// Where a screen reader stands when a layer opens and closes (A11Y-03): Android moves its focus to nothing by itself, so it is taken
// to the first heading of a sheet or a dialog once that is up, and back to the control that opened it once it has gone. Only while a
// screen reader is on, and never away from an open keyboard.
import { createContext, useCallback, useEffect, useRef } from 'react';
import { AccessibilityInfo, Keyboard } from 'react-native';

type Host = Parameters<typeof AccessibilityInfo.sendAccessibilityEvent>[0];
/** Given by a layer: a heading inside it says it is there, and gets back how to say it has gone. Null outside a layer. */
export const LayerHeadingContext = createContext<((heading: Host) => () => void) | null>(null);

/** After a layer has gone the screen behind it is given back to the reader; only then can a control there be focused. */
const SETTLE_MS = 100;
/** The control pressed last, for as long as it is on the screen. */
let pressed: Host | null = null;
/** Where a layer that has just closed is about to send the reader; one that opens in its place goes back there instead. */
let waiting: Host | null = null;
let openings = 0;
const gone = new WeakSet<object>();

export function notePressed(control: Host | null): void { pressed = control; }
export function noteGone(control: Host | null): void {
  if (!control) return;
  gone.add(control);
  if (pressed === control) pressed = null;
}

const readerOn = (): Promise<boolean> => Promise.resolve(AccessibilityInfo.isScreenReaderEnabled?.()).then(Boolean, () => false);

function moveTo(node: Host | null | undefined): void {
  if (node && !gone.has(node) && !Keyboard.isVisible()) AccessibilityInfo.sendAccessibilityEvent(node, 'focus');
}

function goBack(to: Host | null): void {
  const mine = openings;
  waiting = to;
  void readerOn().then((on) => {
    if (openings !== mine) return;
    if (!on || !to) { waiting = null; return; }
    setTimeout(() => {
      if (openings !== mine) return;
      waiting = null;
      moveTo(to);
    }, SETTLE_MS);
  });
}

/** For a layer, for as long as it is `open`; `upMs` is how long it takes to come up. Returns what its LayerHeadingContext provides. */
export function useLayerFocus(open: boolean, upMs: number): (heading: Host) => () => void {
  const headings = useRef<Host[]>([]).current;
  useEffect(() => {
    if (!open) return undefined;
    const from = pressed ?? waiting;
    waiting = null;
    openings += 1;
    let up: ReturnType<typeof setTimeout> | undefined;
    let live = true;
    void readerOn().then((on) => { if (on && live) up = setTimeout(() => moveTo(headings[0]), upMs); });
    return () => { live = false; clearTimeout(up); goBack(from); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each opening
  }, [open]);
  return useCallback((heading) => {
    headings.push(heading);
    return () => { headings.splice(headings.indexOf(heading), 1); };
  }, [headings]);
}
