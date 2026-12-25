// The picture a closed layer leaves for its fall is never kept for later (resilience review, C-10): a sheet that was replaced, or
// whose host went off, is forgotten at once, so it cannot fall when a normal screen comes back, perhaps after another sign-in.
import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { LayerExitHost } from '../../../design/pg/components/layers';
import { ErasureDialog, Sheet, UiProvider } from '../primitives';

const act = (fn: () => unknown) => ReactTestRenderer.act(async () => { await fn(); });
const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
afterEach(async () => { for (const r of mounted.splice(0)) await act(() => r.unmount()); });

type Host = { enabled?: boolean; owner?: string | null };
const tree = (el: React.ReactNode, host: Host) => <UiProvider theme="night" lang="he">{el}<LayerExitHost {...host} /></UiProvider>;
async function mount(el: React.ReactNode, host: Host = {}) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(() => { r = ReactTestRenderer.create(tree(el, host)); });
  mounted.push(r);
  const falling = () => r.root.findAll((n) => (n.props.testID === 'sheet-leaving' || n.props.testID === 'dialog-leaving') && typeof n.type === 'string');
  return { falling, again: (next: React.ReactNode, h: Host = {}) => act(() => r.update(tree(next, h))) };
}
const sheet = (name: string) => <Sheet key={name} onClose={() => {}}><Text>{name}</Text></Sheet>;
const dialog = (name: string) => <ErasureDialog key={name} title={name} lines={[]} cannotRestore="אי אפשר לשחזר." confirm="למחוק" cancel="ביטול" onConfirm={() => {}} onCancel={() => {}} />;

describe('the kept picture of a closed layer', () => {
  beforeAll(async () => { await mount(sheet('warm')); }, 60_000);

  it.each([['sheet', sheet], ['dialog', dialog]] as const)('%s A gives way to B, B closes as the screen moves to a gate: nothing falls when a normal screen returns', async (_kind, layer) => {
    const m = await mount(layer('a'));
    await m.again(layer('b'));
    await m.again(layer('b'), { enabled: false });
    await m.again(null, { enabled: false });
    expect(m.falling()).toHaveLength(0);
    await m.again(null);
    expect(m.falling()).toHaveLength(0);
  });

  it('a fall that a gate cut short does not start again after it', async () => {
    const m = await mount(sheet('a'));
    await m.again(null);
    expect(m.falling()).toHaveLength(1);
    await m.again(null, { enabled: false });
    await m.again(null);
    expect(m.falling()).toHaveLength(0);
  });

  it('a layer that opens during a fall ends it, although nothing drew the host again', async () => {
    let open!: (on: boolean) => void;
    const Local = () => { const [on, set] = React.useState(false); open = set; return on ? sheet('own') : null; };
    const local = <Local key="local" />;
    const host = <LayerExitHost />;
    const both = (el: React.ReactNode) => <UiProvider theme="night" lang="he">{el}{local}{host}</UiProvider>;
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(() => { r = ReactTestRenderer.create(both(sheet('a'))); });
    mounted.push(r);
    const falling = () => r.root.findAll((n) => n.props.testID === 'sheet-leaving' && typeof n.type === 'string');
    await act(() => r.update(both(null)));
    expect(falling()).toHaveLength(1);
    await act(() => open(true));
    expect(falling()).toHaveLength(0);
  });

  it('a layer opened under one account never falls under another, whichever of the two changes first', async () => {
    const m = await mount(sheet('a'), { owner: 'u1' });
    await m.again(null, { owner: 'u2' });
    expect(m.falling()).toHaveLength(0);
    const n = await mount(sheet('a'), { owner: 'u1' });
    await n.again(sheet('a'), { owner: 'u2' });
    await n.again(null, { owner: 'u2' });
    expect(n.falling()).toHaveLength(0);
    const o = await mount(sheet('a'), { owner: 'u1' });
    await o.again(null, { owner: 'u1' });
    expect(o.falling()).toHaveLength(1);
    await o.again(null, { owner: 'u2' });
    expect(o.falling()).toHaveLength(0);
    await o.again(null, { owner: 'u1' });
    expect(o.falling()).toHaveLength(0);
  });
});
