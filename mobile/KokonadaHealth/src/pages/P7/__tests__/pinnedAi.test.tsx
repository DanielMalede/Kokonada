import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ScrollView } from 'react-native';
import { createCopyPort } from '../../../design/v2/copy/CopyPort.ts';
import { CopyProvider } from '../../../design/v2/copy/useCopy.ts';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider.tsx';
import { createFakeBodyPort, fullBodyView } from '../../../design/lab/pages/P7/fakeBodyPort.ts';
import type { BodyView } from '../../../app/ports/body.ts';
import { BodyPage } from '../BodyPage.tsx';
import { P7_COPY_SPEC, p7CatalogEn } from '../copy/keys.ts';

// P0 (AI Act Art. 50, E2E #90): the AI line is pinned. It is never a descendant of the scroll view, so it cannot scroll
// away, and it is on screen in every state the page has.

const NOW = Date.UTC(2026, 11, 8, 9, 0, 0);
const copyPort = createCopyPort({ spec: P7_COPY_SPEC, catalogs: { en: p7CatalogEn() }, mode: 'strict' });
const base = fullBodyView(NOW);

const STATES: ReadonlyArray<readonly [string, BodyView]> = [
  ['readings', base],
  ['noGrant', { ...base, grant: 'none' }],
  ['staleGrant', { ...base, grant: 'stale' }],
  ['loading', { ...base, grant: 'unknown' }],
  ['noSource', { ...base, restingHr: null, hrv: null, liveHr: null, hcLinked: false, sleep: { deep: null, light: null, rem: null, night: null, at: null } }],
];

function mount(view: BodyView) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <CopyProvider port={copyPort}>
          <BodyPage port={createFakeBodyPort(view)} tier="still" focused={false} now={() => NOW} />
        </CopyProvider>
      </DirectionProvider>,
    );
  });
  return r;
}

describe.each(STATES)('the AI line, %s', (_name, view) => {
  it('is rendered, and is not inside the scroll view', () => {
    const r = mount(view);
    const ai = r.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'body.ai');
    expect(ai.length).toBeGreaterThan(0);
    const scroll = r.root.findByType(ScrollView);
    expect(scroll.findAll((n) => n.props.testID === 'body.ai')).toEqual([]);
    act(() => r.unmount());
  });
});

describe('the pinned AI line place', () => {
  // At font scale 2.0 the line grows and the scroll view simply gets what is left: no inset to measure, nothing to overlap.
  it('is a sibling above the scroll view in one column, so the scroll takes only what is left', () => {
    const r = mount(base);
    const page = r.root.find((n) => typeof n.type === 'string' && n.props.testID === 'body.page');
    const kids = (page.props.children as Array<{ props: { testID: string } }>).map((c) => c.props.testID);
    expect(kids).toEqual(['body.ai.pinned', 'body.scroll']);
    expect(page.props.style).toEqual({ flex: 1 });
    act(() => r.unmount());
  });
});
