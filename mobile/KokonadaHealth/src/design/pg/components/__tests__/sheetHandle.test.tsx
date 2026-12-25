// UI-1160: a sheet that nothing can swipe away (the terms change, L946) is drawn without the grab handle and does not follow a finger.
import React from 'react';
import { byTestId, mount } from '../../__tests__/__fixtures__/render';
import { SheetFrame } from '../layers';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

describe('the handle of a sheet', () => {
  it('is drawn unless the sheet says it has none', () => {
    const count = (el: React.ReactElement) => mount(el).root.findAll((n) => n.props?.testID === 's.handle').length;
    expect(count(<SheetFrame testID="s" />)).toBeGreaterThan(0);
    expect(count(<SheetFrame testID="s" handle />)).toBeGreaterThan(0);
    expect(count(<SheetFrame testID="s" handle={false} />)).toBe(0);
  });

  it('the area under it still holds the head', () => {
    const { root } = mount(<SheetFrame testID="s" handle={false} head={<></>} />);
    expect(byTestId(root, 's.dragArea')).toBeTruthy();
  });
});
