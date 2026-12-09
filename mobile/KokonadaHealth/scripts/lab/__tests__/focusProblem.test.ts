import { focusProblem } from '../lib/device.mjs';

// #345 round 2 (A7 at 02cdc5b): 25 frames of h12, h13 and h14 showed "System UI isn't responding" over the scene and the
// run passed them; only the row-layout report's ground check caught them. A frame is the lab's only when the window
// manager says the focused window is the lab's and the focused app is the lab activity (dumpsys window, read after the
// settle pair, before the frame is accepted).
const APP = { package: 'com.kokonadahealth.lab', activity: 'com.kokonadahealth.lab.DesignLabActivity' };
const dump = (focus: string, app: string) => [
  'WINDOW MANAGER WINDOWS (dumpsys window windows)',
  '      InsetsSource id=3e4e0000 type=statusBars frame=[0,0][1080,128] visible=true mFlags=[]',
  `  mCurrentFocus=${focus}`,
  `  mFocusedApp=${app}`,
].join('\n');
const LAB_WINDOW = 'Window{b0d1c2e u0 com.kokonadahealth.lab/com.kokonadahealth.lab.DesignLabActivity}';
const LAB_APP = 'ActivityRecord{6f2a1b u0 com.kokonadahealth.lab/.DesignLabActivity t42}';

describe('focusProblem: the frame is the lab activity\'s (A7 false green)', () => {
  it('holds the lab activity focused, its component written in full or in the short form', () => {
    expect(focusProblem(dump(LAB_WINDOW, LAB_APP), APP)).toBeNull();
    expect(focusProblem(dump(LAB_WINDOW, 'ActivityRecord{6f2a1b u0 com.kokonadahealth.lab/com.kokonadahealth.lab.DesignLabActivity t42}'), APP)).toBeNull();
  });

  it('holds a window of the lab itself over the activity (a Modal\'s dialog window, Sheet and EmotionListSheet)', () => {
    expect(focusProblem(dump('Window{1a2b3c u0 com.kokonadahealth.lab}', LAB_APP), APP)).toBeNull();
  });

  it('refuses the system\'s "isn\'t responding" dialog over the scene, and names it', () => {
    const p = focusProblem(dump('Window{9f8e7d u0 Application Not Responding: com.android.systemui}', LAB_APP), APP);
    expect(p).toMatch(/focused window is Application Not Responding: com\.android\.systemui, not the lab/);
  });

  it('refuses any other focused window: the notification shade, another app', () => {
    expect(focusProblem(dump('Window{77aa u0 NotificationShade}', LAB_APP), APP)).toMatch(/NotificationShade/);
    expect(focusProblem(dump('Window{77ab u0 com.google.android.apps.nexuslauncher/com.google.android.apps.nexuslauncher.NexusLauncherActivity}', LAB_APP), APP)).toMatch(/nexuslauncher/);
  });

  it('refuses when the focused app is not the lab activity, even with a lab window focused', () => {
    expect(focusProblem(dump(LAB_WINDOW, 'ActivityRecord{1 u0 com.android.settings/.Settings t9}'), APP)).toMatch(/focused app is com\.android\.settings\/\.Settings/);
  });

  it('refuses no focus, and a dump that names none (focus cannot be proved, so the frame cannot be)', () => {
    expect(focusProblem(dump('null', LAB_APP), APP)).toMatch(/no window has focus/);
    expect(focusProblem('WINDOW MANAGER WINDOWS (dumpsys window windows)', APP)).toMatch(/no focused window in dumpsys window/);
    expect(focusProblem(dump(LAB_WINDOW, 'null'), APP)).toMatch(/no focused app/);
  });

  it('judges every display\'s focus: one foreign focus anywhere refuses', () => {
    const two = `${dump(LAB_WINDOW, LAB_APP)}\n  mCurrentFocus=Window{5 u0 Application Not Responding: com.android.systemui}`;
    expect(focusProblem(two, APP)).toMatch(/Application Not Responding/);
  });
});
