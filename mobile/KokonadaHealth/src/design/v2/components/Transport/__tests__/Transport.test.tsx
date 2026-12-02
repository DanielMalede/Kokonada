import React from 'react';
import { Animated, I18nManager, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS } from '../../../tokens/tokens.generated.ts';
import { Icon } from '../../Icon/Icon.tsx';
import { Transport, type TransportProps } from '../Transport.tsx';

// Transport (F10 G8-6; P3 §2 item 13, §4, §5; compliance X4, RA-104, RA-89, E-P3-4):
//   · previous (48), spacing 7 (24), play/pause (a 64 ink disc, spacing 11), 24, next (48), centred; always LTR, and the
//     glyphs never mirrored, in RTL too.
//   · isPlaying is the caller's (the command's result, RA-89): it swaps the glyph and the label at once, nothing else.
//   · A restricted control keeps its slot at opacity 0 and is out of touch, out of TalkBack and out of keyboard focus, by
//     the mechanisms Android reads: pointerEvents none, importantForAccessibility no-hide-descendants on its slot, and
//     focusable false and accessible false on the control itself (accessibilityElementsHidden alone is iOS's).
//   · While any control is restricted, the caller's playing.restricted.body sits spacing 3 (8) under the row, centred, in
//     the meta role, text.secondary; otherwise nothing.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const C = DIRECTIONS.abyss.color.dark;
const LABELS = { previous: 'Previous', next: 'Next', play: 'Play', pause: 'Pause' };
const NOTE = 'Some controls aren’t available right now.';

function mount(props: Partial<TransportProps> = {}) {
  const all: TransportProps = {
    isPlaying: true,
    restrictions: { previous: false, next: false, toggle: false },
    labels: LABELS,
    restrictedNote: NOTE,
    script: 'latin',
    tier: 'full',
    onPrevious: jest.fn(),
    onToggle: jest.fn(),
    onNext: jest.fn(),
    ...props,
  };
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <Transport {...all} />
      </DirectionProvider>,
    );
  });
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `transport${sub}`);
  const has = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `transport${sub}`).length > 0;
  const control = (name: string) => r.root.find((n) => !isHost(n) && n.props.testID === `transport.${name}` && typeof n.props.onPress === 'function');
  return { r, all, byId, has, control, unmount: () => act(() => r.unmount()) };
}

afterEach(() => jest.restoreAllMocks());

describe('Transport', () => {
  it('previous 48, 24, the 64 ink disc, 24, next 48, centred and laid LTR in every direction', () => {
    for (const rtl of [false, true]) {
      jest.replaceProperty(I18nManager, 'isRTL', rtl);
      const view = mount();
      expect(flat(view.byId('.row'))).toMatchObject({ flexDirection: 'row', direction: 'ltr', justifyContent: 'center', alignItems: 'center' });
      expect(flat(view.byId('.previous'))).toMatchObject({ width: BASE.target.min, height: BASE.target.min });
      expect(flat(view.byId('.next'))).toMatchObject({ width: BASE.target.min, height: BASE.target.min });
      expect(flat(view.byId('.toggle'))).toMatchObject({ width: BASE.spacing['11'], height: BASE.spacing['11'], borderRadius: BASE.spacing['11'] / 2, backgroundColor: C.text.primary.hex });
      expect(flat(view.byId('.toggleSlot'))).toMatchObject({ marginLeft: BASE.spacing['7'], marginRight: BASE.spacing['7'] });
      const order = (view.byId('.row').children as Node[]).map((n) => n.props.testID);
      expect(order).toEqual(['transport.previousSlot', 'transport.toggleSlot', 'transport.nextSlot']);
      view.unmount();
      jest.restoreAllMocks();
    }
  });

  it('the glyphs: previous, play or pause in text.onInk on the disc, next; none of them mirrors', () => {
    const view = mount({ isPlaying: false });
    expect(view.r.root.findAllByType(Icon).map((i) => [i.props.name, i.props.tone])).toEqual([['previous', 'primary'], ['play', 'onInk'], ['next', 'primary']]);
    view.unmount();
  });

  it('isPlaying swaps the glyph and the label at once, and nothing else', () => {
    const playing = mount({ isPlaying: true });
    expect([playing.control('toggle').props.accessibilityLabel, playing.r.root.findAllByType(Icon)[1].props.name]).toEqual(['Pause', 'pause']);
    playing.unmount();
    const paused = mount({ isPlaying: false });
    expect([paused.control('toggle').props.accessibilityLabel, paused.r.root.findAllByType(Icon)[1].props.name]).toEqual(['Play', 'play']);
    paused.unmount();
  });

  it('each control is a button named by the caller and calls its own handler once', () => {
    const view = mount();
    for (const [name, handler] of [['previous', 'onPrevious'], ['toggle', 'onToggle'], ['next', 'onNext']] as const) {
      expect(view.control(name).props.accessibilityRole).toBe('button');
      act(() => view.control(name).props.onPress());
      expect((view.all[handler] as jest.Mock).mock.calls.length).toBe(1);
    }
    view.unmount();
  });

  it.each(['previous', 'next', 'toggle'] as const)('restricted %s: its slot kept at opacity 0, out of touch, out of TalkBack and out of keyboard focus by Android’s own props', (name) => {
    const view = mount({ restrictions: { previous: name === 'previous', next: name === 'next', toggle: name === 'toggle' } });
    const slot = view.byId(`.${name}Slot`);
    expect([flat(slot).opacity, slot.props.pointerEvents, slot.props.importantForAccessibility]).toEqual([0, 'none', 'no-hide-descendants']);
    const control = view.control(name);
    expect([control.props.focusable, control.props.accessible]).toEqual([false, false]);
    act(() => control.props.onPress());
    const handler = name === 'previous' ? 'onPrevious' : name === 'next' ? 'onNext' : 'onToggle';
    expect((view.all[handler] as jest.Mock).mock.calls.length).toBe(0);
    for (const other of ['previous', 'next', 'toggle'].filter((o) => o !== name)) {
      const s = view.byId(`.${other}Slot`);
      expect([other, flat(s).opacity, s.props.pointerEvents, s.props.importantForAccessibility, view.control(other).props.focusable]).toEqual([other, undefined, 'auto', 'auto', true]);
    }
    view.unmount();
  });

  it('with any control restricted, the caller’s note sits 8 under the row, centred, meta role, text.secondary; with none, nothing', () => {
    const restricted = mount({ restrictions: { previous: true, next: false, toggle: false } });
    const note = restricted.byId('.restricted');
    expect(note.props.children).toBe(NOTE);
    expect(flat(note)).toMatchObject({ textAlign: 'center', marginTop: BASE.spacing['3'], fontSize: BASE.type.ui.caption.latin.size, color: C.text.secondary.hex });
    restricted.unmount();
    const open = mount();
    expect(open.has('.restricted')).toBe(false);
    open.unmount();
  });

  it.each(['full', 'low'] as const)('%s: each control scales to cta.pressScale over motion.press on press, and back (D333-2)', (tier) => {
    for (const name of ['previous', 'toggle', 'next']) {
      const timing = jest.spyOn(Animated, 'timing');
      const view = mount({ tier });
      act(() => view.control(name).props.onPressIn());
      act(() => view.control(name).props.onPressOut());
      expect([name, timing.mock.calls.map(([, c]) => [c.toValue, c.duration])]).toEqual([name, [[DIRECTIONS.abyss.cta.pressScale, BASE.motion.press.duration], [1, BASE.motion.press.duration]]]);
      view.unmount();
      timing.mockRestore();
    }
  });

  it('still: no control scales on press (D333-2)', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const view = mount({ tier: 'still' });
    for (const name of ['previous', 'toggle', 'next']) {
      act(() => view.control(name).props.onPressIn());
      act(() => view.control(name).props.onPressOut());
    }
    expect(timing).not.toHaveBeenCalled();
    view.unmount();
  });

  it('keyboard or D-pad focus draws the focus ring on the control it is on', () => {
    const view = mount();
    act(() => view.control('next').props.onFocus());
    expect(view.has('.next.focusRing')).toBe(true);
    expect(view.has('.previous.focusRing')).toBe(false);
    view.unmount();
  });
});
