// P5's lab scenes: every state in both faces, and the preview scene draws the real page in preview_only
// with READY held until the page is shown and the window's insets arrived.

import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { P5_LAB_SCENES, p5SceneId } from '../scenes';
import { ProbeRegistry } from '../../../probe/Probe';
import { LabMotionPortsContext, SceneFactsContext, type SceneFacts } from '../../../scenes/FieldScene';

jest.mock('@shopify/react-native-skia', () => require('../../../__tests__/__fixtures__/skiaHeadless').skiaHeadless());

const answered = (on: boolean) => ({ read: () => Promise.resolve(on), subscribe: () => () => {} });
const PORTS = { reduceMotion: answered(false), powerSave: answered(false) };
const STATES = ['preview', 'held', 'required', 'checkError'] as const;

describe('P5 lab scenes', () => {
  it('every state has a scene in both faces', () => {
    for (const face of ['dark', 'light'] as const) {
      for (const s of STATES) expect(Object.keys(P5_LAB_SCENES)).toContain(p5SceneId(face, s));
    }
  });

  it('the preview scene draws preview_only and reports a tier once shown with insets', async () => {
    const id = p5SceneId('dark', 'preview');
    const { Component } = P5_LAB_SCENES[id]!;
    const facts: SceneFacts[] = [];
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <ProbeRegistry onMeasure={() => {}}>
          <SceneFactsContext.Provider value={(f) => facts.push(f)}>
            <LabMotionPortsContext.Provider value={PORTS}>
              <Component clock={null as never} t={0} params={{ scene: id } as never} />
            </LabMotionPortsContext.Provider>
          </SceneFactsContext.Provider>
        </ProbeRegistry>,
      );
    });
    const host = tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props.onInsetsChange === 'function');
    await act(async () => {
      host[0]!.props.onInsetsChange({ nativeEvent: { insets: { top: 24, bottom: 48, left: 0, right: 0 }, frame: { x: 0, y: 0, width: 412, height: 915 } } });
      await new Promise((r) => setImmediate(r));
    });
    expect(tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'p5.close')).toHaveLength(1);
    expect(facts[facts.length - 1]!.tier).not.toBeNull();
  });
});
