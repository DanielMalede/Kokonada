// A layer over a screen (a sheet, an erasure dialog): while one is open the screen's own content is hidden from TalkBack
// (importantForAccessibility "no-hide-descendants" on everything behind it), and the hardware back button closes the layer
// first. The surface owns two parts, the content and the overlays; a layer is drawn in the overlays, which are never hidden.
import { createContext, useContext, useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';

export type ModalLayerOptions = {
  /** A legal layer (consent, a document): the field behind it turns neutral for as long as it is open. */
  neutral?: boolean;
};
export type ModalLayerApi = { open(options?: ModalLayerOptions): () => void };
/** Provided by ScreenSurface: how a layer says it is open. Null outside a surface (a layer then hides nothing). */
export const ModalLayerContext = createContext<ModalLayerApi | null>(null);
/** True inside the surface's overlays part. */
export const OverlaySlotContext = createContext(false);

/**
 * Register an open layer with the surface for as long as `open` holds, and, in development, refuse a layer that is open
 * in the content part of the surface: it would hide itself along with the content (render it in the `overlays` prop).
 */
export function useModalLayer(open: boolean, name: string, options: ModalLayerOptions = {}): void {
  const api = useContext(ModalLayerContext);
  const inOverlays = useContext(OverlaySlotContext);
  if (__DEV__ && open && api && !inOverlays) throw new Error(`${name} is open in the content of a ScreenSurface: render it in the surface's overlays prop, so the content behind it can be hidden from TalkBack without hiding it too`);
  const neutral = options.neutral === true;
  useEffect(() => (open && api ? api.open({ neutral }) : undefined), [open, api, neutral]);
}

/**
 * The hardware back button while a layer is open: it is always handled (nothing behind the layer sees it), and it asks the
 * layer to close; a busy layer stays, and `onBusy` can say so (prototype :986). The listener is added once per opening, so of two open
 * layers the one that opened last answers, whichever was drawn again since.
 */
export function useBackToClose(open: boolean, onClose: () => void, busy = false, onBusy?: () => void): void {
  const now = useRef({ onClose, busy, onBusy });
  now.current = { onClose, busy, onBusy };
  useEffect(() => {
    if (!open) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (now.current.busy) now.current.onBusy?.();
      else now.current.onClose();
      return true;
    });
    return () => sub.remove();
  }, [open]);
}
