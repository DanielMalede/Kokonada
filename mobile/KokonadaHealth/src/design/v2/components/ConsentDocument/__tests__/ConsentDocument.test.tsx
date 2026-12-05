import React from 'react';
import { StyleSheet, Text, type NativeScrollEvent } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { readerSpace } from '../../LegalReader/readerSpace.ts';
import { textStyle } from '../../Text/Text.tsx';
import { ConsentDocument, moreBelow, PreviewMarker, ScrollCue, type ConsentBlock, type ConsentDocumentProps } from '../ConsentDocument.tsx';

// ConsentDocument (F10 group F; P5 §2.1 "ConsentDocument", §0.2, §3; QA-139, RA-133): the consent text, in the reader's
// block grammar, inside the page's own scroll.
//
//   · Sections: headings in ui.title at the direction's weight, text.primary, a header; paragraphs in ui.body,
//     text.primary; the reader's gaps (reader.headingGapAbove / headingGapBelow / paragraphGap).
//   · The category list: the reader's list grammar (a listIndent hanging column, a "•" in text.secondary that TalkBack
//     does not read, listItemGap between items); a source qualifier on its own line in ui.legal, text.secondary.
//   · Selectable, never an image, never scroll-gated; the blocks render the caller's text exactly (no truncation props,
//     no transform), so what is drawn equals what is hashed (RA-133).
//   · The preview marker (preview mode only): ui.label in text.primary with an info glyph, spacing.3, a 1 dp line.control
//     hairline across the column, then spacing.5. Its words are the caller's.
//   · ScrollCue: the 1 dp hairline at the bottom block's top edge, only while more content is below (moreBelow).

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;
const SPACE = readerSpace({ base: BASE, direction: T });

const BLOCKS: readonly ConsentBlock[] = [
  { kind: 'heading', text: 'H-ONE' },
  { kind: 'paragraph', text: 'P-ONE https://example.invalid/x  two  spaces' },
  { kind: 'list', items: [{ text: 'ITEM-A' }, { text: 'ITEM-B', qualifier: 'Q-B' }] },
  { kind: 'paragraph', text: 'P-TWO' },
  { kind: 'heading', text: 'H-TWO' },
];

function mount(props: ConsentDocumentProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <ConsentDocument {...props} />
      </DirectionProvider>,
    );
  });
  const id = props.testID ?? 'consentDocument';
  const all = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  return { r, all, unmount: () => act(() => r.unmount()) };
}

describe('ConsentDocument', () => {
  it.each(['dark', 'light'] as const)('%s: headings in ui.title, a header; paragraphs in ui.body; both text.primary', (face) => {
    const view = mount({ blocks: BLOCKS, script: 'latin' }, face);
    const headings = view.all('.heading');
    expect(headings.map((h) => [h.props.children, h.props.accessibilityRole])).toEqual([['H-ONE', 'header'], ['H-TWO', 'header']]);
    expect(flat(headings[0])).toMatchObject(textStyle({ base: BASE, direction: T, color: T.color[face] }, 'title', 'latin', 'primary'));
    expect(flat(view.all('.paragraph')[0])).toMatchObject({ fontSize: BASE.type.ui.body.latin.size, color: T.color[face].text.primary.hex });
    view.unmount();
  });

  it('the reader’s gaps: none above the first block, headingGapBelow under a heading, paragraphGap between blocks, headingGapAbove above a later heading', () => {
    const view = mount({ blocks: BLOCKS, script: 'latin' });
    const blocks = view.all('.blocks')[0].children as Node[];
    expect(blocks.map((b) => flat(b).marginTop ?? 0)).toEqual([0, SPACE.headingGapBelow, SPACE.paragraphGap, SPACE.paragraphGap, SPACE.headingGapAbove]);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: the category list: a listIndent bullet column TalkBack skips, listItemGap, a qualifier on its own line in ui.legal, text.secondary', (face) => {
    const view = mount({ blocks: BLOCKS, script: 'latin' }, face);
    const markers = view.all('.list.marker');
    expect(markers.map((m) => [flat(m).width, m.props.importantForAccessibility, m.props.accessibilityElementsHidden])).toEqual([
      [SPACE.listIndent, 'no-hide-descendants', true],
      [SPACE.listIndent, 'no-hide-descendants', true],
    ]);
    expect(markers[0].findByType(Text).props.children).toBe('•');
    expect(flat(markers[0].findByType(Text)).color).toBe(T.color[face].text.secondary.hex);
    const items = view.all('.list.item');
    expect(items.map((i) => flat(i).marginTop ?? 0)).toEqual([0, SPACE.listItemGap]);
    const qualifier = view.all('.list.qualifier');
    expect(qualifier.map((q) => q.props.children)).toEqual(['Q-B']);
    expect(flat(qualifier[0])).toMatchObject({ fontSize: BASE.type.ui.legal.latin.size, color: T.color[face].text.secondary.hex });
    view.unmount();
  });

  it('every line is selectable in the selection token, never truncated, and renders the caller’s text exactly (RA-133)', () => {
    const view = mount({ blocks: BLOCKS, script: 'latin' });
    const texts = view.r.root.findAll((n) => isHost(n) && /\.(heading|paragraph|list\.text|list\.qualifier)$/.test(String(n.props.testID)));
    expect(texts).toHaveLength(7);
    for (const t of texts) {
      expect([t.props.selectable, t.props.selectionColor, t.props.numberOfLines, t.props.ellipsizeMode, t.props.adjustsFontSizeToFit]).toEqual([true, T.color.dark.selection.hex, undefined, undefined, undefined]);
    }
    expect(view.all('.paragraph')[0].props.children).toBe('P-ONE https://example.invalid/x  two  spaces');
    expect(view.all('.list.text').map((t) => t.props.children)).toEqual(['ITEM-A', 'ITEM-B']);
    view.unmount();
  });

  it('never an image and never a press: no Image, no Pressable, no link role', () => {
    const view = mount({ blocks: BLOCKS, script: 'latin' });
    const hosts = view.r.root.findAll(isHost);
    expect(hosts.filter((n) => String(n.type) === 'Image' || typeof n.props.onPress === 'function' || n.props.accessibilityRole === 'link')).toEqual([]);
    view.unmount();
  });

  it('Hebrew sets its own metrics', () => {
    const view = mount({ blocks: BLOCKS, script: 'hebrew' });
    expect(flat(view.all('.paragraph')[0]).lineHeight).toBe(BASE.type.ui.body.hebrew.lineHeight);
    view.unmount();
  });

  it('no marker unless the page passes one', () => {
    const view = mount({ blocks: BLOCKS, script: 'latin' });
    expect(view.all('.marker')).toEqual([]);
    view.unmount();
  });
});

describe('PreviewMarker', () => {
  it.each(['dark', 'light'] as const)('%s: ui.label in text.primary with the info glyph, spacing.3, a 1 dp line.control hairline, then spacing.5', (face) => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <DirectionProvider direction="abyss" face={face}>
          <PreviewMarker label="PREVIEW" script="latin" />
        </DirectionProvider>,
      );
    });
    const by = (id: string) => r.root.find((n) => isHost(n) && n.props.testID === id);
    expect(by('previewMarker.label').props.children).toBe('PREVIEW');
    expect(flat(by('previewMarker.label'))).toMatchObject({ fontSize: BASE.type.ui.label.latin.size, color: T.color[face].text.primary.hex });
    expect(r.root.findAll((n) => isHost(n) && n.props.testID === 'previewMarker.glyph')).toHaveLength(1);
    expect(flat(by('previewMarker.hairline'))).toMatchObject({ height: BASE.topBar.hairline, backgroundColor: T.color[face].line.control.hex, marginTop: BASE.spacing['3'] });
    expect(flat(by('previewMarker')).marginBottom).toBe(BASE.spacing['5']);
    act(() => r.unmount());
  });
});

describe('PreviewMarker at font 2.0 (RA-3)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('D352-1: its info glyph is centred on the label’s first line by the platform’s own line (a ui.label strut beside it) at fontScale 2, in text.primary', () => {
    jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 360, height: 800, scale: 2.625, fontScale: 2 });
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <DirectionProvider direction="abyss" face="dark">
          <PreviewMarker label="PREVIEW" script="latin" />
        </DirectionProvider>,
      );
    });
    const glyph = r.root.find((n) => isHost(n) && n.props.testID === 'previewMarker.glyph');
    expect([flat(glyph).flexDirection, flat(glyph).alignItems, flat(glyph).marginTop]).toEqual(['row', 'center', undefined]);
    const strut = r.root.find((n) => isHost(n) && n.props.testID === 'previewMarker.glyph.strut');
    expect([strut.props.children, flat(strut).lineHeight]).toEqual(['\u200B', BASE.type.ui.label.latin.lineHeight]);
    const icon = glyph.find((n) => !isHost(n) && n.props.name === 'info');
    expect([icon.props.size, icon.props.tone]).toEqual(['xs', 'primary']);
    act(() => r.unmount());
  });
});

describe('ScrollCue and moreBelow', () => {
  const ev = (offset: number, viewport: number, content: number) =>
    ({ contentOffset: { x: 0, y: offset }, layoutMeasurement: { width: 300, height: viewport }, contentSize: { width: 300, height: content } }) as NativeScrollEvent;

  it.each([
    [0, 500, 1200, true],
    [699, 500, 1200, true],
    [700, 500, 1200, false],
    [699.5, 500, 1200, false],
    [0, 500, 400, false],
    [Number.NaN, 500, 1200, true],
    [0, 500, Number.NaN, true],
    [0, Number.NaN, 1200, true],
    [0, 500, Number.POSITIVE_INFINITY, true],
  ] as const)('offset %d, viewport %d, content %d → more below: %s', (offset, viewport, content, expected) => {
    expect(moreBelow(ev(offset, viewport, content))).toBe(expected);
  });

  it.each(['dark', 'light'] as const)('%s: a 1 dp line.control line while more is below; the same 1 dp of room, transparent, when not', (face) => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    const tree = (visible: boolean) => (
      <DirectionProvider direction="abyss" face={face}>
        <ScrollCue visible={visible} />
      </DirectionProvider>
    );
    act(() => {
      r = ReactTestRenderer.create(tree(true));
    });
    const cue = () => r.root.find((n) => isHost(n) && n.props.testID === 'scrollCue');
    expect(flat(cue())).toMatchObject({ height: BASE.topBar.hairline, backgroundColor: T.color[face].line.control.hex });
    expect([cue().props.importantForAccessibility, cue().props.pointerEvents]).toEqual(['no-hide-descendants', 'none']);
    act(() => r.update(tree(false)));
    expect(flat(cue())).toMatchObject({ height: BASE.topBar.hairline, backgroundColor: 'transparent' });
    act(() => r.unmount());
  });
});
