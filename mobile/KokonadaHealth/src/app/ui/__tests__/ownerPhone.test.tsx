// MB-800: the fixtures' screens are drawn on the owner's phone at normal text, not in jest's own 750 x 1334 window at 200%.
import React from 'react';
import { Text } from 'react-native';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { UiProvider } from '../primitives';
import { phone, render, texts } from './__fixtures__/rt';

function Seen() {
  const { fontScale, widthDp } = usePG();
  return <Text>{`${widthDp} at ${fontScale}`}</Text>;
}
const seen = async () => texts((await render(<UiProvider theme="night" lang="he"><Seen /></UiProvider>)).root);

describe('the window of the shared fixtures', () => {
  it('is the owner\'s phone at normal text', async () => { expect(await seen()).toBe('384 at 1'); });
  it('is what a suite says instead', async () => {
    phone({ width: 360, fontScale: 2 });
    expect(await seen()).toBe('360 at 2');
  });
  it('and the owner\'s phone again in the next test', async () => { expect(await seen()).toBe('384 at 1'); });
});
