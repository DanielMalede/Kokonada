// The parity walk: shows the states of the table one after the other, as the driver on the PC asks for them, and says when each
// stands still for its picture. The app is not mounted while this shows, so nothing here meets its store, session or services.
import React, { useEffect, useRef, useState } from 'react';
import { LogBox, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { hideSystemSplash } from '../../../src/app/PebbleApp';
import { inkSignals } from '../../../src/design/pg/ink/inkSignals';
import { t, type StrKey } from '../../../src/i18n/v3/t';
import { setSecure } from '../../../src/native/secure';
import { installClock, resetClock } from './clock';
import type { Control } from './control';
import { Stage, type Look } from './Stage';
import { MOVES, STATES, worldFor } from './states';
import { installTextScale, setTextScale } from './textScale';
import type { World } from './world';

const BEAT_MS = 5_000;
const sleep = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });
/** The film's own clapper: this square is there from the moment the move is made. */
export const CLAPPER = '#FF00FF';
type Shown = { key: number; world: World; look: Look };

/** What the driver has to press, by testID or by the words on the button. */
const pressOf = (id: string, look: Look) => (STATES.find((s) => s.id === id)?.press ?? []).map((p) => (p.startsWith('@') ? `text:${t(p.slice(1) as StrKey, look.lang)}` : `id:${p}`));

export function ParityWalk({ control, onLeave }: { control: Control; onLeave: () => void }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const [clap, setClap] = useState(false);
  const world = useRef<World | null>(null);

  useEffect(() => {
    let on = true;
    let held: string | null = null;
    const uninstall = [installClock(), installTextScale()];
    // Some screens ask for FLAG_SECURE, which would make every picture of them black. Nothing here is a person's.
    const open = setInterval(() => setSecure(false), 50);
    const beat = setInterval(() => world.current?.beat(), BEAT_MS);
    // The developer's yellow banner would lie over the tab bar in the pictures; the log itself still goes to Metro.
    LogBox.ignoreAllLogs(true);
    hideSystemSplash();

    const stage = async (id: string, look: Look, key: number) => {
      const before = world.current;
      resetClock();
      const next = await worldFor(id, look);
      if (!on) { next.dispose(); return; }
      setTextScale(look.fontScale);
      inkSignals.reset();
      world.current = next;
      setShown({ key, world: next, look });
      before?.dispose();
    };

    void (async () => {
      let after = 0;
      for (;;) {
        const c = await control.next(after);
        if (!on) return;
        if (c === null || c.cmd === 'leave') break;
        if (c.cmd === 'wait') continue;
        after = c.seq;
        try {
          if (c.cmd === 'fire') {
            const move = held === null ? undefined : MOVES[held];
            if (!move || !world.current) throw new Error('nothing is held');
            setClap(true);
            await move(world.current);
            await control.report({ seq: c.seq, id: held ?? undefined, ok: true });
          } else {
            const look: Look = { theme: c.theme, lang: c.lang, fontScale: c.fontScale, reducedMotion: c.reducedMotion };
            setClap(false);
            held = c.then ?? null;
            await stage(c.id, look, c.seq);
            await sleep(c.settleMs);
            setSecure(false);
            await control.report({ seq: c.seq, id: c.id, ok: true, press: pressOf(c.id, look) });
          }
        } catch (e) {
          await control.report({ seq: c.seq, id: c.cmd === 'show' ? c.id : undefined, ok: false, error: e instanceof Error ? e.message : String(e) });
        }
      }
      if (on) onLeave();
    })();

    return () => {
      on = false;
      clearInterval(open);
      clearInterval(beat);
      setSecure(false);
      world.current?.dispose();
      world.current = null;
      inkSignals.reset();
      uninstall.forEach((u) => u());
      LogBox.ignoreAllLogs(false);
    };
  }, [control, onLeave]);

  return (
    <GestureHandlerRootView style={styles.fill}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        {shown ? <Stage key={shown.key} world={shown.world} {...shown.look} /> : <View testID="parity-waiting" style={styles.fill} />}
        {clap ? <View testID="parity-clapper" pointerEvents="none" style={styles.clapper} /> : null}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 }, clapper: { position: 'absolute', left: 0, bottom: 0, width: 16, height: 16, backgroundColor: CLAPPER } });
