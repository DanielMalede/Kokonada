import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { P7_SCENES } from '../../../design/lab/pages/P7/scenes.tsx';
import { ProbeRegistry } from '../../../design/lab/probe/Probe';

// P7's lab scenes (spec §7): each id is `pages.abyss.<face>.P7.<state>`, renders its one `stage` probe and draws its
// state from the fake BodyPort. Not registered in sceneGroups/pages.ts yet (see the lane report).

type Node = ReactTestRenderer.ReactTestInstance;
const isHost = (n: Node) => typeof n.type === 'string';

describe('P7 lab scenes', () => {
  it('ids sit under pages.abyss.<face>.P7', () => {
    for (const id of Object.keys(P7_SCENES)) expect(id).toMatch(/^pages\.abyss\.(dark|light)\.P7\.[a-zA-Z]+$/);
    expect(Object.keys(P7_SCENES)).toContain('pages.abyss.dark.P7.full');
  });

  it.each(Object.keys(P7_SCENES))('%s renders its stage probe and its state', (id) => {
    const Scene = P7_SCENES[id].Component;
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <ProbeRegistry onMeasure={() => {}}>
          <Scene clock={{ t: { value: 0 } } as never} t={0} params={{ run: 'r', scene: id, clock: 'fixed', t: 0, stepMs: 0, frames: 1 }} />
        </ProbeRegistry>,
      );
    });
    const ids = r.root.findAll((n) => isHost(n) && typeof n.props.testID === 'string').map((n) => n.props.testID as string);
    const probes = r.root.findAll((n) => isHost(n) && n.props.nativeID === 'probe-stage');
    expect(probes).toHaveLength(1);
    const state = id.split('.')[4];
    const expected: Record<string, string> = { noGrant: 'body.consent', staleGrant: 'body.consent', noSource: 'body.noSource', garmin: 'body.section.garmin' };
    expect(ids).toContain(expected[state] ?? 'body.row.resting');
    act(() => r.unmount());
  });
});
