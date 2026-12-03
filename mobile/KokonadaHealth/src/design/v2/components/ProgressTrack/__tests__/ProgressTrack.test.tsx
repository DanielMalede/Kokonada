import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS } from '../../../tokens/tokens.generated.ts';
import { LRI, PDI } from '../../LegalReader/legalDocument.ts';
import { formatClock, progressFraction, ProgressTrack, type ProgressTrackProps } from '../ProgressTrack.tsx';

// ProgressTrack (F10 G8-6; P3 §2 item 11; QA-131, RA-79, CMP-016): a read-only, stepped readout of where the track is.
//   · A slider.track (4) bar: the elapsed part in text.primary, the rest in line.hairline; always LTR.
//   · Elapsed and duration under it in ui.label with tabular figures, LTR-isolated, elapsed at the left, duration at the
//     right, in every direction. The position is clamped to [0, duration]; the page's positionClock steps it at 1 Hz.
//   · An unknown duration (null, 0, negative, not finite) gives no bar and no duration: the elapsed time alone.
//   · One accessibility node with the caller's position.a11y label: no thumb, no seek, never adjustable, never a live region.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const C = DIRECTIONS.abyss.color.dark;

function mount(props: Partial<ProgressTrackProps>) {
  const all: ProgressTrackProps = { positionMs: 61_000, durationMs: 200_000, accessibilityLabel: '1:01 of 3:20', script: 'latin', ...props };
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <ProgressTrack {...all} />
      </DirectionProvider>,
    );
  });
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `progressTrack${sub}`);
  const has = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `progressTrack${sub}`).length > 0;
  return { r, byId, has, unmount: () => act(() => r.unmount()) };
}

describe('formatClock and progressFraction', () => {
  it.each([[0, '0:00'], [999, '0:00'], [61_000, '1:01'], [599_999, '9:59'], [3_600_000, '1:00:00'], [3_725_000, '1:02:05'], [-5, '0:00'], [Number.NaN, '0:00']])('%d ms reads %s', (ms, text) => {
    expect(formatClock(ms)).toBe(text);
  });

  it.each([[61_000, 200_000, 0.305], [-1, 200_000, 0], [300_000, 200_000, 1], [null, 200_000, 0], [Number.NaN, 200_000, 0], [10, null, null], [10, 0, null], [10, -1, null], [10, Number.POSITIVE_INFINITY, null]] as const)(
    'position %p of %p is %p (clamped; an unknown duration has none)',
    (pos, dur, f) => {
      expect(progressFraction(pos, dur)).toBe(f);
    },
  );
});

describe('ProgressTrack', () => {
  it('the bar: slider.track tall, the elapsed part text.primary over line.hairline, always LTR', () => {
    const view = mount({});
    expect(flat(view.byId('.bar'))).toMatchObject({ height: BASE.slider.track, backgroundColor: C.line.hairline.hex, direction: 'ltr' });
    expect(flat(view.byId('.fill'))).toMatchObject({ height: BASE.slider.track, width: `${(61_000 / 200_000) * 100}%`, backgroundColor: C.text.primary.hex });
    view.unmount();
  });

  it.each(['latin', 'hebrew'] as const)('%s: the times in ui.label with tabular figures, LTR-isolated, in a row laid LTR', (script) => {
    const view = mount({ script });
    const t = BASE.type.ui.label[script];
    for (const [sub, text] of [['.elapsed', '1:01'], ['.duration', '3:20']] as const) {
      const n = view.byId(sub);
      expect(n.props.children).toBe(`${LRI}${text}${PDI}`);
      expect(flat(n)).toMatchObject({ fontSize: t.size, lineHeight: t.lineHeight, fontVariant: ['tabular-nums'] });
    }
    expect(flat(view.byId('.times'))).toMatchObject({ flexDirection: 'row', justifyContent: 'space-between', direction: 'ltr' });
    view.unmount();
  });

  it('an unknown duration: no bar and no duration, the elapsed time alone', () => {
    const view = mount({ durationMs: null });
    expect([view.has('.bar'), view.has('.duration'), view.byId('.elapsed').props.children]).toEqual([false, false, `${LRI}1:01${PDI}`]);
    view.unmount();
  });

  it('one node with the caller’s label: not adjustable, no live region, nothing under it focusable or pressable', () => {
    const view = mount({});
    const root = view.byId('');
    expect([root.props.accessible, root.props.accessibilityLabel, root.props.accessibilityRole, root.props.accessibilityLiveRegion, root.props.accessibilityValue]).toEqual([true, '1:01 of 3:20', undefined, 'none', undefined]);
    expect(view.r.root.findAll((n) => typeof n.props.onPress === 'function' || typeof n.props.onResponderMove === 'function')).toHaveLength(0);
    view.unmount();
  });
});
