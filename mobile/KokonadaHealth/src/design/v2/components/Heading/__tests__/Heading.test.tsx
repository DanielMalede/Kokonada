import React from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { fontFace } from '../../../typeface/faces.ts';
import { Heading, type HeadingProps } from '../Heading.tsx';

// Heading (F10 group C): a page's or a section's title, the header role so TalkBack moves heading by heading (P1 §6), in
// ui.display (the age title, P1 A.1 item 3) or ui.title at the direction's weight. It can take TalkBack's focus once when
// it mounts: the blocked title, ErrorState's title (P1 §6).

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;
const sendEvent = AccessibilityInfo.sendAccessibilityEvent as unknown as jest.Mock;

function mount(props: HeadingProps, face: Face = 'dark') {
  const tree = (p: HeadingProps) => (
    <DirectionProvider direction="abyss" face={face}>
      <Heading {...p} />
    </DirectionProvider>
  );
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(tree(props));
  });
  const heading = () => r.root.find((n) => isHost(n) && n.props.testID === (props.testID ?? 'heading'));
  return { r, heading, update: (p: HeadingProps) => act(() => r.update(tree(p))), unmount: () => act(() => r.unmount()) };
}

beforeEach(() => sendEvent.mockClear());

describe('Heading', () => {
  it.each([['display', 300], ['title', 500]] as const)('ui.%s at the direction’s weight (%s), the header role', (level, weight) => {
    for (const script of ['latin', 'hebrew'] as const) {
      const view = mount({ level, script, children: 'How old are you?' });
      const t = BASE.type.ui[level][script];
      expect(T.type.ui[level].weight).toBe(weight);
      expect(view.heading().props.accessibilityRole).toBe('header');
      expect(flat(view.heading())).toMatchObject({ ...fontFace(BASE.type.face.ui, weight), fontSize: t.size, lineHeight: t.lineHeight, color: T.color.dark.text.primary.hex, textAlign: 'left' });
      expect(view.heading().props.numberOfLines).toBeUndefined();
      view.unmount();
    }
  });

  it.each(['dark', 'light'] as const)('%s: text.primary, title by default, centred when asked', (face) => {
    const view = mount({ script: 'latin', align: 'center', children: 'Something went wrong' }, face);
    expect(flat(view.heading())).toMatchObject({ fontSize: BASE.type.ui.title.latin.size, color: T.color[face].text.primary.hex, textAlign: 'center' });
    view.unmount();
  });

  it('takes TalkBack focus once at mount when asked, and only then', () => {
    const plain = mount({ script: 'latin', children: 'Title' });
    expect(sendEvent).not.toHaveBeenCalled();
    plain.unmount();
    const focused = mount({ script: 'latin', focusOnMount: true, children: 'Title' });
    expect(sendEvent).toHaveBeenCalledTimes(1);
    expect(sendEvent.mock.calls[0][1]).toBe('focus');
    focused.update({ script: 'latin', focusOnMount: true, children: 'Title, again' });
    expect(sendEvent).toHaveBeenCalledTimes(1);
    focused.unmount();
  });
});
