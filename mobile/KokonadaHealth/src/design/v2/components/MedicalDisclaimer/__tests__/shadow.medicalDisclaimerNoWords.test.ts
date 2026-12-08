import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { MEDICAL_CONSULT_KEY, MEDICAL_DISCLAIMER_KEY, MedicalDisclaimer, type MedicalKey } from '../MedicalDisclaimer.tsx';

// RA-2 (#333's /ship audit at 7382ee3), T11: every word MedicalDisclaimer renders comes from the caller's lookup,
// whatever module it would come from. The closure guard reads the source; this reads what is rendered, so a one-word
// literal, a joined array or words imported from a sibling module fail here too.
type J = ReactTestRenderer.ReactTestRendererJSON | ReactTestRenderer.ReactTestRendererJSON[] | string | null;
function strings(node: J, out: string[] = []): string[] {
  if (node === null) return out;
  if (typeof node === 'string') {
    out.push(node);
    return out;
  }
  if (Array.isArray(node)) {
    for (const n of node) strings(n, out);
    return out;
  }
  for (const c of node.children ?? []) strings(c as J, out);
  return out;
}
function render(copy: (k: MedicalKey) => string | null): string[] {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      React.createElement(DirectionProvider, { direction: 'abyss', face: 'dark' } as never, React.createElement(MedicalDisclaimer, { copy, script: 'latin' })),
    );
  });
  const out = strings(r.toJSON() as J);
  act(() => r.unmount());
  return out;
}

it('with the text: the only strings rendered are the two the lookup returned', () => {
  const S = { [MEDICAL_DISCLAIMER_KEY]: '⁣S1⁣', [MEDICAL_CONSULT_KEY]: '⁣S2⁣' } as Record<MedicalKey, string>;
  expect(render((k) => S[k]).sort()).toEqual([S[MEDICAL_DISCLAIMER_KEY], S[MEDICAL_CONSULT_KEY]].sort());
});

it('held: nothing rendered carries a word of its own', () => {
  // D352-1: a held slot renders a LineStrut, lines of zero-width spaces that draw nothing; they are not words, and nothing
  // else is rendered.
  const strut = (s: string) => /^[\u200B\n]+$/.test(s);
  const all = render(() => null);
  expect(all.length).toBeGreaterThan(0);
  expect(all.filter((s) => !strut(s)).filter((s) => /\s/.test(s.trim()) || /[A-Za-z֐-׿]{2,}/.test(s))).toEqual([]);
  expect(all.every(strut)).toBe(true);
});
