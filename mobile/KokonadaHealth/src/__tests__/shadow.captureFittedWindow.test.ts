// mobile/KokonadaHealth/src/__tests__/shadow.captureFittedWindow.test.ts
// RA-2, RA-3 (#345 at beb3b51): a fitted window's probes are window coordinates; the harness must move them to screen
// coordinates before it classifies or samples them, and the stage's top inset must match the window it laid out in.
import { classifyProbes } from '../../scripts/lab/lib/protocol.mjs';
import * as capture from '../../scripts/lab/capture.mjs';

const SCREEN = { width: 1080, height: 2400 };
const API30 = { x: 0, y: 63, width: 1080, height: 2211 };
const API35 = { x: 0, y: 128, width: 1080, height: 2209 };
const ready = (h: number, stageTopPx?: number) => ({
  pixelRatio: 2.625, stageTopPx,
  probes: { stage: { dp: { x: 0, y: 0, width: 411.43, height: h / 2.625 }, px: { x: 0, y: 0, width: 1080, height: h } } },
});
const fn = (name: string) => (capture as Record<string, unknown>)[name] as (...a: unknown[]) => any;

describe('shadow: probes on a fitted window (RA-3, UI-483)', () => {
  it('stageWindow names which window the stage filled', () => {
    expect(fn('stageWindow')(ready(2211), SCREEN, API30)).toBe('fitted');
    expect(fn('stageWindow')(ready(2400), SCREEN, API35)).toBe('edgeToEdge');
    expect(fn('stageWindow')(ready(1500), SCREEN, API35)).toBeNull();
  });

  it('a fitted stage is inside the app region once moved to screen coordinates, never "under the system bars"', () => {
    const probes = fn('screenProbes')(ready(2211), SCREEN, API30);
    const { inside, excluded } = classifyProbes(probes, SCREEN, API30);
    expect(excluded).toEqual([]);
    expect((inside as Record<string, unknown>).stage).toEqual({ x: 0, y: 63, width: 1080, height: 2211 });
  });

  it('an edge-to-edge stage keeps its coordinates', () => {
    expect(fn('screenProbes')(ready(2400), SCREEN, API35).stage.px).toEqual({ x: 0, y: 0, width: 1080, height: 2400 });
  });
});

describe('shadow: the stage top inset matches the window (RA-2, UI-522)', () => {
  it('refuses a 0 top inset on an edge-to-edge window', () => {
    expect(fn('insetProblem')(ready(2400, 0), SCREEN, API35)).toMatch(/UI-522/);
  });
  it('accepts the status bar on edge to edge, and 0 on a fitted window', () => {
    expect(fn('insetProblem')(ready(2400, 128), SCREEN, API35)).toBeNull();
    expect(fn('insetProblem')(ready(2211, 0), SCREEN, API30)).toBeNull();
  });
  it('refuses the status bar\'s height on a fitted window (a doubled inset)', () => {
    expect(fn('insetProblem')(ready(2211, 63), SCREEN, API30)).toMatch(/UI-522/);
  });
  it('refuses a READY that carries no top inset', () => {
    expect(fn('insetProblem')(ready(2400), SCREEN, API35)).toMatch(/no stage top inset/);
  });
});
