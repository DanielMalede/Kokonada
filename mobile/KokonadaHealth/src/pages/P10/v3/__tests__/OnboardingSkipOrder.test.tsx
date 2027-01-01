// A11Y-14: TalkBack reads in tree order; the skip button was drawn last, so the whole screen was read before it could be reached.
import React from 'react';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { OnboardingScreen } from '../OnboardingScreen';

describe('onboarding reading order', () => {
  it('the skip button comes before the line and the primary in the tree', async () => {
    const h = await harness();
    const r = await h.mount(<OnboardingScreen />);
    const order = r.root.findAll((n) => typeof n.type === 'string' && ['onb-skip', 'onb-line', 'primary'].includes(n.props.testID)).map((n) => n.props.testID);
    expect(order[0]).toBe('onb-skip');
    expect(order).toContain('onb-line');
  });
});
