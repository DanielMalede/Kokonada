import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { ReservedSlot, type ReservedSlotProps } from '../ReservedSlot.tsx';
import { HeldTextProvider } from '../heldText.tsx';

// TEST BUILD ONLY (the owner's ruling of 2026-12-08): under a HeldTextProvider, a heldCopy slot whose key the overlay
// words draws those words instead of the strut. Without the provider, or for a key it does not word, nothing changes.

type Node = ReactTestRenderer.ReactTestInstance;
const isHost = (n: Node) => typeof n.type === 'string';

function mount(props: ReservedSlotProps, lookup?: (key: string) => string | null) {
  const slot = <ReservedSlot {...props} />;
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        {lookup ? <HeldTextProvider lookup={lookup}>{slot}</HeldTextProvider> : slot}
      </DirectionProvider>,
    );
  });
  const texts = () => r.root.findAll((n) => isHost(n) && String(n.type) === 'Text').map((n) => String(n.props.children));
  const byId = (id: string) => r.root.findAll((n) => isHost(n) && n.props.testID === id);
  return { texts, byId };
}

const HELD: ReservedSlotProps = { kind: 'heldCopy', id: 'session.heart.action', role: 'cta', script: 'latin', lines: 1, lines2x: 2 };

describe('ReservedSlot · the test build held-text overlay', () => {
  it('without a provider, a held slot is the strut, no words', () => {
    const m = mount(HELD);
    expect(m.byId('reservedSlot.session.heart.action.strut')).toHaveLength(1);
    expect(m.texts().join('')).not.toContain('Play');
  });

  it('with a provider that words the key, the slot draws the words, keeps its testID and drops the strut', () => {
    const m = mount(HELD, (k) => (k === 'session.heart.action' ? 'Play from your heart rate' : null));
    expect(m.texts()).toContain('Play from your heart rate');
    expect(m.byId('reservedSlot.session.heart.action')).toHaveLength(1);
    expect(m.byId('reservedSlot.session.heart.action.strut')).toHaveLength(0);
  });

  it('a key the provider does not word stays the strut', () => {
    const m = mount(HELD, () => null);
    expect(m.byId('reservedSlot.session.heart.action.strut')).toHaveLength(1);
  });

  it('a voice role draws in the voice face', () => {
    const m = mount({ ...HELD, role: 'voice' }, () => 'Feeling steady');
    expect(m.texts()).toContain('Feeling steady');
  });

  it('a reservedPlace is never worded', () => {
    const m = mount({ kind: 'reservedPlace', id: 'onboarding.consentPlace' }, () => 'never');
    expect(m.texts()).not.toContain('never');
  });
});
