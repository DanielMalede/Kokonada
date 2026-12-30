// T-2: the caption under the body pebble stands 6 under it (L550: 282 under the pebble's 276) and the readings start at 300, 24 under it. With no
// caption the same 24. These were right only while the old measurement was 10 dp short; the room is now stated.
import React from 'react';
import { StyleSheet } from 'react-native';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleSpace } from '../../../../app/ui/Pebble';
import { layout } from '../../../../app/theme/pebble';
import { BodyScreen } from '../BodyScreen';
import { BODY_CAPTION_TAIL } from '../metrics';

const iso = (ago: number) => new Date(Date.now() - ago).toISOString();

async function open(withReading: boolean) {
  const h = await harness({ granted: true });
  if (withReading) {
    h.srv.pulse = { body: { bodyState: 'active', estimate: true, source: 'ble_strap', sampleAt: iso(10_000) }, restingHr: null };
    h.store.setState({ liveHr: { bpm: 72, at: Date.now() - 2_000 } });
  }
  const r = await h.mount(<BodyScreen />);
  await flush();
  return r;
}

describe('the body page under its pebble', () => {
  it('with a reading: the caption 6 under the pebble, what follows 24 under it', async () => {
    const r = await open(true);
    expect(BODY_CAPTION_TAIL + layout.gap).toBe(282 - (212 + 64));
    expect(r.root.findByType(PebbleSpace).props.tail).toBe(BODY_CAPTION_TAIL);
    const caption = r.root.findAll((n) => n.props.testID === 'pebble-caption' && typeof n.type === 'string')[0];
    // the frame puts its 12 gap between the head and the list: the caption gives it back
    expect(StyleSheet.flatten(caption.props.style).marginBottom).toBe(-layout.gap);
  });

  it('with no consent: the words start 24 under the pebble, the default room', async () => {
    const h = await harness();
    const r = await h.mount(<BodyScreen />);
    await flush();
    expect(r.root.findByType(PebbleSpace).props.tail).toBeUndefined();
    expect((r.root.findByType(PebbleSpace).props.tail ?? layout.gap) + layout.gap).toBe(300 - (212 + 64));
  });
});
