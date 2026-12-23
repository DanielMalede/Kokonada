// The plate takes a press inside its circle only (docs/build-plan/prototype.html :787).
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Plate } from '../Pebble';
import { UiProvider } from '../primitives';

describe('the plate', () => {
  it('turns a press inside the circle into a point, and leaves the corners of its square alone', async () => {
    const onTap = jest.fn();
    let r!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => { r = ReactTestRenderer.create(<UiProvider theme="night" lang="he"><Plate taps={[]} onTap={onTap} label="לוח" size={236} /></UiProvider>); });
    const press = (x: number, y: number) => r.root.findAll((n) => n.props.testID === 'plate' && typeof n.props.onPress === 'function')[0].props.onPress({ nativeEvent: { locationX: x, locationY: y } });
    press(4, 4); press(232, 230);
    expect(onTap).not.toHaveBeenCalled();
    press(177, 118);
    expect(onTap).toHaveBeenCalledWith({ x: 0.5, y: 0 });
    await ReactTestRenderer.act(async () => r.unmount());
  });
});
