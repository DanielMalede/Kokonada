import { createOnboardingPort } from '../adapters/onboardingAdapter';

// The onboarding port (B1 P10 §3; P1 charter §0.5): the plate's haptics over the device's, by the token
// fallbacks (place and replace a tick, remove a clock tick), and Begin/Skip through the shell's flags.

describe('onboardingAdapter', () => {
  it('maps each plate event to its haptic, and a failing module never throws', () => {
    const fired: string[] = [];
    const port = createOnboardingPort({ flags: { markOnboardingSeen: async () => ({ ok: true }) }, trigger: (t) => { fired.push(t); } });
    port.haptics.fire('place');
    port.haptics.fire('replace');
    port.haptics.fire('remove');
    expect(fired).toEqual(['effectTick', 'effectTick', 'clockTick']);
    const broken = createOnboardingPort({ flags: { markOnboardingSeen: async () => ({ ok: true }) }, trigger: () => { throw new Error('no module'); } });
    expect(() => broken.haptics.fire('place')).not.toThrow();
  });

  it('markOnboardingSeen is the shell flags port\'s own', async () => {
    const calls: number[] = [];
    const port = createOnboardingPort({ flags: { markOnboardingSeen: async () => { calls.push(1); return { ok: false }; } }, trigger: () => {} });
    await expect(port.flags.markOnboardingSeen()).resolves.toEqual({ ok: false });
    expect(calls).toEqual([1]);
  });
});
