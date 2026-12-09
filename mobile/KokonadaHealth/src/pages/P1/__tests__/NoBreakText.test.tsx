import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider';
import { NoBreakText, splitAddresses } from '../copy/NoBreakText';

// Test build (B1 designer, P1 and P11 `who`): privacy@kokonada.com broke mid-token at 2.0 and in RTL ("privacy@kokonada" then
// ".com" on the next line). An address is laid out as one inline unit, so the line wraps before it, never inside it.

describe('P1 · splitAddresses', () => {
  it('finds an address between words and keeps the rest verbatim', () => {
    expect(splitAddresses('Responsible for your data: Kokonada · privacy@kokonada.com')).toEqual([
      { text: 'Responsible for your data: Kokonada · ', address: false },
      { text: 'privacy@kokonada.com', address: true },
    ]);
  });

  it('text with no address is one plain segment, and an address at either end leaves no empty segment', () => {
    expect(splitAddresses('No contact here.')).toEqual([{ text: 'No contact here.', address: false }]);
    expect(splitAddresses('a@b.co is the contact.')).toEqual([{ text: 'a@b.co', address: true }, { text: ' is the contact.', address: false }]);
  });

  it('a sentence-ending full stop is not part of the address', () => {
    expect(splitAddresses('Write to privacy@kokonada.com.')).toEqual([
      { text: 'Write to ', address: false },
      { text: 'privacy@kokonada.com', address: true },
      { text: '.', address: false },
    ]);
  });
});

describe('P1 · NoBreakText', () => {
  const render = async (text: string) => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <DirectionProvider direction="abyss" face="dark"><NoBreakText text={text} role="legal" script="latin" tone="secondary" selectable testID="c" /></DirectionProvider>,
      );
    });
    return tree;
  };

  it('draws the address as its own inline unit, and the whole line keeps one accessible name', async () => {
    const text = 'Responsible for your data: Kokonada · privacy@kokonada.com';
    const tree = await render(text);
    const unit = tree.root.findAll((n) => n.props.testID === 'c.address' && typeof n.type === 'string');
    expect(unit).toHaveLength(1);
    expect(unit[0].type).toBe('View');
    const outer = tree.root.find((n) => n.props.testID === 'c' && typeof n.type === 'string');
    expect(outer.props.accessibilityLabel).toBe(text);
    const inner = tree.root.find((n) => n.props.testID === 'c.address.text' && typeof n.type === 'string');
    expect(inner.props.children).toBe('privacy@kokonada.com');
    expect(inner.props.selectable).toBe(true);
  });

  it('a line without an address is a plain Text', async () => {
    const tree = await render('Nothing to call.');
    expect(tree.root.findAll((n) => n.props.testID === 'c.address')).toHaveLength(0);
    expect(tree.root.find((n) => n.props.testID === 'c' && typeof n.type === 'string').props.children).toBe('Nothing to call.');
  });
});
