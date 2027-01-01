// The v3 layers on track 1's glass (build-plan integration; designer review of #378, must-fix 2): a sheet, a dialog and an
// erasure dialog are GlassPanels (track 1's overlay look, which holds text at 4.5:1 over the field), never a flat fill; a
// sheet's body scrolls and its actions stay outside the scroll, so the closing and saving buttons are always reachable,
// at 100% and at 200% text; a sheet is its own primary-button scope.
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { PrimaryScope } from '../../../design/pg/components/Buttons';
import { Dialog } from '../forms';
import { ErasureDialog, PrimaryButton, Sheet, UiProvider } from '../primitives';

async function mount(el: React.ReactElement) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => { r = ReactTestRenderer.create(<UiProvider theme="night" lang="he">{el}</UiProvider>); });
  return r;
}
const longBody = Array.from({ length: 40 }, (_, i) => <Text key={i}>{`שורה ${i}`}</Text>);

describe('v3 layers on glass', () => {
  it('a sheet is a GlassPanel for sheets; its body scrolls; its actions sit outside the scroll', async () => {
    const r = await mount(
      <Sheet onClose={() => {}} testID="s" actions={<PrimaryButton label="לשמור לסט הבא" onPress={() => {}} />}>{longBody}</Sheet>,
    );
    const panel = r.root.findByType(GlassPanel);
    expect(panel.props.usage).toBe('sheets');
    const scroll = panel.findByType(ScrollView);
    expect(scroll.findAllByType(Text).length).toBeGreaterThanOrEqual(40);
    expect(scroll.findAll((n) => n.props.testID === 'primary')).toHaveLength(0);
    expect(panel.findAll((n) => n.props.testID === 'sheet-actions' && typeof n.type === 'string')).toHaveLength(1);
    expect(r.root.findAllByType(PrimaryScope).length).toBeGreaterThanOrEqual(1);
  });

  it('a dialog and an erasure dialog are GlassPanels for dialogs, scrolling, with their buttons reachable', async () => {
    const r = await mount(<Dialog onClose={() => {}}>{longBody}</Dialog>);
    expect(r.root.findByType(GlassPanel).props.usage).toBe('dialogs');
    expect(r.root.findByType(GlassPanel).findAllByType(ScrollView)).toHaveLength(1);
    const e = await mount(
      <ErasureDialog title="למחוק?" lines={['שורה']} cannotRestore="אי אפשר לשחזר" confirm="למחוק" cancel="ביטול" onConfirm={() => {}} onCancel={() => {}} />,
    );
    const panel = e.root.findByType(GlassPanel);
    expect(panel.props.usage).toBe('dialogs');
    const scroll = panel.findByType(ScrollView);
    expect(scroll.findAll((n) => n.props.testID === 'erasure-action')).toHaveLength(0);
    expect(panel.findAll((n) => n.props.testID === 'erasure-action' && typeof n.type !== 'string').length).toBeGreaterThanOrEqual(2);
  });

  it('extra content of an erasure dialog (a checkbox) sits inside its card', async () => {
    const r = await mount(
      <ErasureDialog title="למחוק?" lines={[]} cannotRestore="אי אפשר לשחזר" confirm="למחוק" cancel="ביטול" onConfirm={() => {}} onCancel={() => {}}>
        <View testID="forget-row" />
      </ErasureDialog>,
    );
    expect(r.root.findByType(GlassPanel).findAll((n) => n.props.testID === 'forget-row' && typeof n.type === 'string')).toHaveLength(1);
  });
});
