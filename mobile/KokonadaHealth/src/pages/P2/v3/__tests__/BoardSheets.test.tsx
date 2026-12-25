// The board's three sheets head as the prototype's do (.sheet: the title in the voice and the 48 dp cross at its end, a head that
// does not scroll), and the list and context sheets end on "סיום" as their one primary (SH-pick-03/04, SH-context-02/07,
// SH-setplan-06).
import React from 'react';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PrimaryButton } from '../../../../app/ui/primitives';
import { ContextSheet, PickSheet, SetPlanSheet } from '../BoardSheets';

const closers = (root: any) => root.findAll((n: any) => n.props.accessibilityLabel === 'סגירה' && typeof n.props.onPress === 'function' && typeof n.type !== 'string');
// The screen-level PrimaryButton (app/ui/primitives), once per button, never the shared button's own inner views.
const primaries = (root: any) => root.findAllByType(PrimaryButton);

describe.each([
  ['pick', () => <PickSheet />, 'pick'],
  ['context', () => <ContextSheet />, 'context'],
  ['setplan', () => <SetPlanSheet />, 'setplan'],
] as const)('the %s sheet', (_name, render, kind) => {
  it('has the cross at the end of its title, and the cross closes it', async () => {
    const h = await harness();
    h.s().openSheet({ kind } as never);
    const r = await h.mount(render());
    const x = closers(r.root);
    expect(x.length).toBeGreaterThanOrEqual(1);
    await act(() => x[0].props.onPress());
    expect(h.s().sheet).toBeNull();
  });
});

describe('"סיום" is the primary of the list and context sheets', () => {
  it.each([['pick', () => <PickSheet />], ['context', () => <ContextSheet />]] as const)('%s', async (kind, render) => {
    const h = await harness();
    h.s().openSheet({ kind } as never);
    const r = await h.mount(render());
    const p = primaries(r.root);
    expect(p).toHaveLength(1);
    expect(p[0].props.label).toBe('סיום');
    await act(() => p[0].props.onPress());
    expect(h.s().sheet).toBeNull();
  });
});

// UI-1145 (audit4 row 7, SH.context :635): the context sheet's head is "הקשר" with "· לא חובה" after it, smaller and in the third
// tone, inside the same heading.
describe('the context sheet head', () => {
  it('says the context is optional, inside its heading', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'context' } as never);
    const r = await h.mount(<ContextSheet />);
    const head = r.root.findAll((n: any) => n.props.accessibilityRole === 'header' && typeof n.type !== 'string')[0];
    expect(texts(head)).toContain('הקשר');
    const optional = head.findAll((n: any) => n.props.testID === 'context-optional' && typeof n.type !== 'string')[0];
    expect(optional.props.tone).toBe(3);
    expect(optional.props.step).toBe('body');
    expect(optional.props.children).toBe('· לא חובה');
  });
});
