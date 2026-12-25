// The v3 primitives carry the design rules the token contract states (rules R-02, R-04, R-05, R-06):
// a 48dp hit box on the view bounds, a primary button with a busy text and no spinner, an erasure dialog whose
// two buttons are identical and which says "אי אפשר לשחזר", and no vibration anywhere in the v3 code.
import React from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import * as fs from 'fs';
import * as path from 'path';
import { pressables, byTestId } from './__fixtures__/rt';
import { PrimaryButton, QuietButton, GlassButton, ErasureDialog, Notice, UiProvider } from '../primitives';
import { ErasureDialog as DesignErasureDialog } from '../../../design/pg/components/ErasureDialog';

async function mount(el: React.ReactElement) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => { r = ReactTestRenderer.create(<UiProvider theme="night" lang="he">{el}</UiProvider>); });
  return r;
}
const flat = (p: ReactTestRenderer.ReactTestInstance) => StyleSheet.flatten(typeof p.props.style === 'function' ? p.props.style({ pressed: false }) : p.props.style) ?? {};
const texts = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAllByType(Text).map((t) => [].concat(t.props.children).join('')).join(' ');

describe('v3 primitives', () => {
  it('every pressable is at least 48 x 48 on its own bounds (no hitSlop)', async () => {
    const r = await mount(<>
      <PrimaryButton label="ליצור סט" onPress={() => {}} />
      <QuietButton label="ניקוי" onPress={() => {}} />
      <GlassButton label="להשאיר" onPress={() => {}} />
    </>);
    const ps = pressables(r.root);
    expect(ps).toHaveLength(3);
    for (const p of ps) {
      const st = flat(p);
      expect(st.minHeight).toBeGreaterThanOrEqual(48);
      expect(st.minWidth).toBeGreaterThanOrEqual(48);
      expect(p.props.hitSlop).toBeUndefined();
    }
    expect(flat(ps[0]).minHeight).toBeGreaterThanOrEqual(50);
  });

  it('the primary button: one press calls once; disabled never calls; busy shows its text with an ellipsis and no spinner', async () => {
    const onPress = jest.fn();
    const r = await mount(<PrimaryButton label="ליצור סט" onPress={onPress} />);
    await ReactTestRenderer.act(async () => { pressables(r.root)[0].props.onPress(); });
    expect(onPress).toHaveBeenCalledTimes(1);
    const r2 = await mount(<PrimaryButton label="ליצור סט" onPress={onPress} disabled />);
    expect(pressables(r2.root)[0].props.disabled).toBe(true);
    expect(pressables(r2.root)[0].props.accessibilityState).toMatchObject({ disabled: true });
    const r3 = await mount(<PrimaryButton label="שומרים" onPress={onPress} busy />);
    expect(texts(r3)).toContain('שומרים…');
    expect(r3.root.findAllByType(ActivityIndicator)).toHaveLength(0);
    expect(pressables(r3.root)[0].props.accessibilityState).toMatchObject({ busy: true });
  });

  it('the erasure dialog: two identical buttons, neither primary, and the line "אי אפשר לשחזר" in bold', async () => {
    const r = await mount(
      <ErasureDialog title="למחוק את הרגע הזה?" lines={['הרגע נמחק מהארכיון.']} cannotRestore="אי אפשר לשחזר את הרגע."
        confirm="למחוק" cancel="להשאיר" onConfirm={() => {}} onCancel={() => {}} />,
    );
    const ps = byTestId(r.root, 'erasure-action');
    expect(ps).toHaveLength(2);
    expect(flat(ps[0])).toEqual(flat(ps[1]));
    expect(byTestId(r.root, 'primary')).toHaveLength(0);
    const line = r.root.findAll((n) => n.type === Text && n.props.testID === 'cannot-restore')[0];
    expect(StyleSheet.flatten(line.props.style).fontWeight).toBe('600'); // .cq li.irr (prototype :151); a face the app holds, 700 is not
    expect(texts(r)).toContain('אי אפשר לשחזר');
  });

  it('the erasure dialog refuses a text without "אי אפשר לשחזר"', async () => {
    await expect(mount(
      <ErasureDialog title="t" lines={[]} cannotRestore="something else" confirm="a" cancel="b" onConfirm={() => {}} onCancel={() => {}} />,
    )).rejects.toThrow(/אי אפשר לשחזר/);
  });

  it('the erasure dialog while busy: "מוחקים…" with no spinner, both buttons off, the scrim does not close it', async () => {
    const onCancel = jest.fn();
    const r = await mount(
      <ErasureDialog title="t" lines={[]} cannotRestore="אי אפשר לשחזר." confirm="למחוק" cancel="להשאיר" busyLabel="מוחקים…"
        busy onBusy={() => {}} onConfirm={() => {}} onCancel={onCancel} />,
    );
    expect(texts(r)).toContain('מוחקים…');
    expect(r.root.findAllByType(ActivityIndicator)).toHaveLength(0);
    const ps = byTestId(r.root, 'erasure-action');
    expect(ps.every((p) => p.props.disabled === true)).toBe(true);
    await ReactTestRenderer.act(async () => { byTestId(r.root, 'scrim')[0].props.onPress(); });
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('while busy the action itself says so, not dimmed, and cancel is off (prototype :653)', async () => {
    const r = await mount(<ErasureDialog title="t" lines={[]} cannotRestore="אי אפשר לשחזר." confirm="למחוק" cancel="ביטול" busyLabel="מוחקים…" busy onBusy={() => {}} onConfirm={() => {}} onCancel={() => {}} />);
    const ps = byTestId(r.root, 'erasure-action');
    expect(ps.map((p) => p.props.accessibilityLabel)).toEqual(['ביטול', 'מוחקים…']);
    expect(ps[1].props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    const faces = r.root.findAll((n) => n.props.testID === 'erasure-action.visual' && typeof n.type === 'string');
    expect(faces.map((f) => flat(f).opacity ?? 1)).toEqual([0.45, 1]);
  });

  it('with a sentence for the wait, the whole dialog becomes the wait: no buttons, no question, and a bar that claims no progress (prototype :658)', async () => {
    const r = await mount(<ErasureDialog title="למחוק?" lines={['שורה']} cannotRestore="אי אפשר לשחזר." confirm="למחוק" cancel="ביטול" busyLabel="מוחקים את החשבון" busyText="קודם בשרת, ואז במכשיר." busy onBusy={() => {}} onConfirm={() => {}} onCancel={() => {}} />);
    expect(texts(r)).toBe('מוחקים את החשבון קודם בשרת, ואז במכשיר.');
    expect(byTestId(r.root, 'erasure-action')).toHaveLength(0);
    const bar = r.root.findAll((n) => n.props.testID === 'busy-bar' && typeof n.type === 'string')[0];
    expect(flat(bar).height).toBe(5);
    expect(bar.props).toMatchObject({ accessibilityRole: 'progressbar', accessibilityState: { busy: true } });
    expect(bar.props.accessibilityValue).toBeUndefined();
  });

  it('after a failure the action offers another try in the words it is given, still equal to cancel', async () => {
    const dialog = (failed?: string) => <ErasureDialog title="t" lines={[]} cannotRestore="אי אפשר לשחזר." confirm="למחוק" cancel="ביטול" retryLabel="לנסות שוב" failed={failed} onConfirm={() => {}} onCancel={() => {}} />;
    expect(byTestId((await mount(dialog())).root, 'erasure-action')[1].props.accessibilityLabel).toBe('למחוק');
    const ps = byTestId((await mount(dialog('המחיקה לא הושלמה.'))).root, 'erasure-action');
    expect(ps[1].props.accessibilityLabel).toBe('לנסות שוב');
    expect(flat(ps[0])).toEqual(flat(ps[1]));
  });

  it.each([
    ['למחוק', 'מוחקים…'],
    ['לאפס', 'לאפס…'],
  ])('busy without words of its own: the action %s reads %s in its place, and both buttons are held (:653)', async (confirm, shown) => {
    const r = await mount(<ErasureDialog title="t" lines={[]} cannotRestore="אי אפשר לשחזר." confirm={confirm} cancel="ביטול" busy onBusy={() => {}} onConfirm={() => {}} onCancel={() => {}} />);
    const ps = byTestId(r.root, 'erasure-action');
    expect(ps.map((p) => p.props.accessibilityLabel)).toEqual(['ביטול', shown]);
    expect(ps.every((p) => p.props.disabled === true)).toBe(true);
    expect(ps[1].props.accessibilityState).toMatchObject({ busy: true });
  });

  it('failed without words of its own offers "לנסות שוב", the sentence just above the buttons; null keeps the action (a wrong password)', async () => {
    const dialog = (retryLabel?: null) => <ErasureDialog title="t" lines={[]} cannotRestore="אי אפשר לשחזר." confirm="למחוק" cancel="ביטול" failed="המחיקה לא הושלמה." retryLabel={retryLabel} onConfirm={() => {}} onCancel={() => {}}><Text>תוכן</Text></ErasureDialog>;
    const r = await mount(dialog());
    expect(texts(r)).toBe('t אי אפשר לשחזר. תוכן המחיקה לא הושלמה. ביטול לנסות שוב');
    expect(byTestId((await mount(dialog(null))).root, 'erasure-action')[1].props.accessibilityLabel).toBe('למחוק');
  });

  it('it is the design dialog itself, one drawing of it in the app', async () => {
    const r = await mount(<ErasureDialog title="t" lines={[]} cannotRestore="אי אפשר לשחזר." confirm="למחוק" cancel="ביטול" onConfirm={() => {}} onCancel={() => {}} />);
    expect(r.root.findAllByType(DesignErasureDialog)).toHaveLength(1);
  });

  it('the disclosure notice renders its whole text and is never truncated', async () => {
    const r = await mount(<Notice text="שירות AI מציע את השירים לפי מה שסימנת. הוא עלול לטעות." />);
    const t = r.root.findByProps({ testID: 'notice' });
    expect(t.props.numberOfLines).toBeUndefined();
    expect(texts(r)).toContain('הוא עלול לטעות.');
  });

  it('no v3 file calls a vibration or sound API (rule R-06)', () => {
    const roots = ['src/app', 'src/state/v3', 'src/navigation/v3', 'src/pages', 'src/splash', 'src/i18n/v3']
      .map((p) => path.join(__dirname, '../../../..', p)).filter((p) => fs.existsSync(p));
    const bad: string[] = [];
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const f = path.join(d, e.name);
        if (e.isDirectory()) { if (e.name !== '__tests__') walk(f); continue; }
        if (!/\.(ts|tsx)$/.test(e.name)) continue;
        const src = fs.readFileSync(f, 'utf8');
        if (/\bVibration\b|react-native-haptic|expo-haptics|Sound\.play|from ['"][^'"]*haptics['"]/.test(src)) bad.push(f);
      }
    };
    roots.forEach(walk);
    expect(bad).toEqual([]);
  });
});
