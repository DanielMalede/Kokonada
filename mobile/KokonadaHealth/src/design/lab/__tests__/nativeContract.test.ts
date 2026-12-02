/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';
import { LAB_EVENTS, LAB_PROPS } from '../LabRoot';
import { parseLabArgs } from '../params';

const LAB_DIR_EXTRA = 'dir';
// SCENES reaches FieldView, whose fieldImage.tsx reads Skia's FilterMode on load: the setup stub lacks it (__fixtures__/skiaHeadless.ts).
jest.mock('@shopify/react-native-skia', () => require('./__fixtures__/skiaHeadless').skiaHeadless());

// MB-085. The lab activity (Kotlin) and the lab runtime (JS) meet at a handful of names: the launch
// options the activity passes as initial props, and the device events it sends. A rename on one side
// alone would make the lab start with no arguments or never hear a command, and nothing would fail
// until a capture timed out on the phone. So the names are pinned to each other here, at their CALL
// SITES in the Kotlin code, with comments stripped first: a name that survives only in a comment
// proves nothing (the round-1 review's MF-3).

const APP = path.resolve(__dirname, '../../../..');
const code = fs.readFileSync(path.join(APP, 'android/app/src/lab/java/com/kokonadahealth/lab/DesignLabActivity.kt'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\/\/[^\n]*/g, '');

describe('the lab activity and the lab runtime use the same names', () => {
  it('the comment-stripped code still holds the activity (the strip did not empty it)', () => {
    expect(code).toContain('class DesignLabActivity');
  });

  it.each([
    ['labArgs', `putBundle("${LAB_PROPS.args}"`],
    ['nonStringKeys', `putStringArrayList("${LAB_PROPS.nonStringKeys}"`],
    ['powerSave', `putBoolean("${LAB_PROPS.powerSave}"`],
  ])('launch option %s is put by the activity under the name LabRoot reads', (_name, callSite) => {
    expect(code).toContain(callSite);
  });

  it.each([
    ['command', `emit("${LAB_EVENTS.command}"`],
    ['power save', `emit("${LAB_EVENTS.powerSave}"`],
  ])('the %s event is emitted under the name LabRoot listens for', (_name, callSite) => {
    expect(code).toContain(callSite);
  });

  it('a command carries its extras as "args" and "nonStringKeys", the keys LabRoot reads', () => {
    expect(code).toContain('putMap("args"');
    expect(code).toContain('putArray("nonStringKeys"');
  });

  it('re-sends the battery-saver state once React is ready, and stops listening when the activity goes', () => {
    const ready = code.slice(code.indexOf('override fun onReactContextInitialized'));
    expect(code).toContain('addReactInstanceEventListener(');
    expect(code).toContain('removeReactInstanceEventListener(');
    expect(ready.slice(0, ready.indexOf('}'))).toContain('emitPowerSave()');
  });

  // F-13 and RA-48 (X-LTR A, DEC-195): the direction is set before React starts (before super.onCreate), from the launch's
  // `dir` extra, the key params.ts takes; anything but "ltr" keeps the right-to-left default, and JS refuses a value that
  // is neither. Left to right also stops allowing RTL, so a device in an RTL locale cannot turn it back.
  it('sets the direction from the dir extra before React starts (before super.onCreate)', () => {
    const onCreate = code.slice(code.indexOf('override fun onCreate'), code.indexOf('override fun onDestroy'));
    const read = onCreate.indexOf(`getStringExtra("${LAB_DIR_EXTRA}")`);
    const superCall = onCreate.indexOf('super.onCreate(');
    expect(read).toBeGreaterThan(-1);
    expect(onCreate.indexOf('allowRTL(this, rtl)')).toBeGreaterThan(read);
    expect(onCreate.indexOf('forceRTL(this, rtl)')).toBeGreaterThan(read);
    expect(superCall).toBeGreaterThan(onCreate.indexOf('forceRTL(this, rtl)'));
    expect(onCreate).toMatch(/val rtl = intent\?\.getStringExtra\("dir"\) != "ltr"/);
  });

  it('the dir extra the activity reads is a launch key params.ts accepts', () => {
    expect(parseLabArgs({ run: 'r', scene: 'smoke', clock: 'realtime', [LAB_DIR_EXTRA]: 'ltr' }, [], { smoke: { periodMs: 1 } }))
      .toMatchObject({ ok: true, params: { dir: 'ltr' } });
  });
});
