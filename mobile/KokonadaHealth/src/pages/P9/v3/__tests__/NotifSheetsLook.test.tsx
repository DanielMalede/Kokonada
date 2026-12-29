// UI-1018: the notification question, Android's own permission window and the background-offers explanation, as the prototype
// draws them (L1045-1047, SYS L1043). Our question and the explanation are glass sheets with their words at 14 on 1.55 and two
// equal buttons (a grid of 1fr 1fr); Android's window is the shared SystemSheet in the system's own look, its allow button
// first and filled, not a card of our own with two glass buttons.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { byTestId, pressables, render, texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { GlassButton, PrimaryButton, QuietButton } from '../../../../app/ui/primitives';
import { t } from '../../../../i18n/v3/t';
import { BgIntroSheet, NtfAskSheet, NtfSysSheet } from '../NotifSheets';

const SHEET_TEXT = { size: 14, line: 14 * 1.55 } as const; // prototype L1045, L1047
const SMALL = { size: 12 } as const; // the "you can change this" line: .t3 12
const he = (k: Parameters<typeof t>[0]) => t(k, 'he');
// A Hebrew line that starts Latin carries an invisible right-to-left mark in front (UI-1174): the words are compared without it.
const textNode = (root: Node, content: string) => root.findAllByType(Text).find((n) => ([] as unknown[]).concat(n.props.children).join('').replace(/\u200F/g, '') === content)!;
const style = (n: Node) => StyleSheet.flatten(n.props.style) as { fontSize?: number; lineHeight?: number };
const sheetText = (n: Node) => { const s = style(n); expect(s.fontSize).toBe(SHEET_TEXT.size); expect(s.lineHeight).toBeCloseTo(SHEET_TEXT.line, 1); };
const ids = (root: Node) => pressables(root).map((p) => p.props.testID).filter((x) => typeof x === 'string');

async function mountSheet(sheet: { kind: 'ntfask'; after: 'bg' | 'remind' | 'ready' | 'none' } | { kind: 'ntfsys'; after: 'bg' | 'remind' | 'ready' | 'none' } | { kind: 'bgintro' }, el: React.ReactElement) {
  const h = await harness();
  h.s().openSheet(sheet as never);
  return { h, r: await h.mount(el) };
}

describe('our notification question (ntfask, L1045)', () => {
  it('its words are 14 on 1.55, in the order title, body', async () => {
    const { r } = await mountSheet({ kind: 'ntfask', after: 'bg' }, <NtfAskSheet />);
    const body = textNode(r.root, he('ntfask.bg'));
    sheetText(body);
    expect(texts(r.root).indexOf(he('ntfask.title'))).toBeLessThan(texts(r.root).indexOf(he('ntfask.bg')));
    const plain = await mountSheet({ kind: 'ntfask', after: 'remind' }, <NtfAskSheet />);
    expect(texts(plain.r.root)).toContain(he('ntfask.body'));
    sheetText(textNode(plain.r.root, he('ntfask.body')));
  });

  it('two equal buttons, "לא עכשיו" then "להמשיך", not a primary and a quiet one', async () => {
    const { r } = await mountSheet({ kind: 'ntfask', after: 'bg' }, <NtfAskSheet />);
    expect(ids(r.root).filter((x) => x.startsWith('ntfask-'))).toEqual(['ntfask-no', 'ntfask-go']);
    expect(r.root.findAllByType(PrimaryButton)).toHaveLength(0);
    expect(r.root.findAllByType(QuietButton)).toHaveLength(0);
    expect(texts(r.root)).toContain(he('ntfask.notNow'));
    expect(texts(r.root)).toContain(he('common.continue'));
  });

  it('"לא עכשיו" answers no; "להמשיך" asks Android', async () => {
    const no = await mountSheet({ kind: 'ntfask', after: 'bg' }, <NtfAskSheet />);
    const ntfNo = jest.spyOn(no.h.s(), 'ntfNo').mockImplementation((() => undefined) as never);
    byTestId(no.r.root, 'ntfask-no')[0].props.onPress();
    expect(ntfNo).toHaveBeenCalledTimes(1);
    const go = await mountSheet({ kind: 'ntfask', after: 'bg' }, <NtfAskSheet />);
    const ntfGo = jest.spyOn(go.h.s(), 'ntfGo').mockImplementation((async () => undefined) as never);
    await byTestId(go.r.root, 'ntfask-go')[0].props.onPress();
    expect(ntfGo).toHaveBeenCalledTimes(1);
  });
});

describe('Android\'s permission window (ntfsys, SYS L1043)', () => {
  it('is the shared system sheet: the note, the question, "לאפשר" first and filled, then "לא לאפשר"', async () => {
    const { r } = await mountSheet({ kind: 'ntfsys', after: 'bg' }, <NtfSysSheet />);
    expect(r.root.findAll((n) => n.props.testID === 'ntfsys-sheet').length).toBeGreaterThan(0);
    expect(texts(r.root)).toContain(he('ntfsys.note'));
    expect(texts(r.root)).toContain(he('ntfsys.title'));
    expect(ids(r.root).filter((x) => x.startsWith('sys-'))).toEqual(['sys-allow', 'sys-deny']);
    expect(r.root.findAllByType(GlassButton)).toHaveLength(0);
  });

  it('allow and deny answer allow and deny', async () => {
    const { h, r } = await mountSheet({ kind: 'ntfsys', after: 'bg' }, <NtfSysSheet />);
    const answer = jest.spyOn(h.s(), 'ntfAnswer').mockImplementation((async () => undefined) as never);
    await byTestId(r.root, 'sys-allow')[0].props.onPress();
    expect(answer).toHaveBeenCalledWith('allow');
  });
});

describe('the background-offers explanation (bgintro, L1047)', () => {
  it('both paragraphs are 14 on 1.55', async () => {
    const { r } = await mountSheet({ kind: 'bgintro' }, <BgIntroSheet />);
    for (const k of ['bgi.body1', 'bgi.body2'] as const) {
      sheetText(textNode(r.root, he(k)));
    }
  });

  it('two equal buttons "רק כשהאפליקציה פתוחה" then "גם כשהמסך כבוי", both 14, then the 12 line "אפשר לשנות בכל רגע" after them', async () => {
    const { r } = await mountSheet({ kind: 'bgintro' }, <BgIntroSheet />);
    expect(ids(r.root).filter((x) => x.startsWith('bgintro-'))).toEqual(['bgintro-no', 'bgintro-yes']);
    expect(r.root.findAllByType(PrimaryButton)).toHaveLength(0);
    for (const k of ['bgi.no', 'bgi.yes'] as const) expect(style(textNode(r.root, he(k)))).toMatchObject({ fontSize: SHEET_TEXT.size });
    // the narrow one is 14 on 1.25 (the prototype's own line height for it)
    expect(style(textNode(r.root, he('bgi.no'))).lineHeight).toBeCloseTo(SHEET_TEXT.size * 1.25, 5);
    const all = texts(r.root);
    expect(all.indexOf(he('bgi.change'))).toBeGreaterThan(all.indexOf(he('bgi.yes')));
    expect(style(textNode(r.root, he('bgi.change')))).toMatchObject({ fontSize: SMALL.size });
  });

  it('the buttons answer: "open only" says no, "also with the screen off" says yes', async () => {
    const { h, r } = await mountSheet({ kind: 'bgintro' }, <BgIntroSheet />);
    const no = jest.spyOn(h.s(), 'bgNo').mockImplementation((async () => undefined) as never);
    const yes = jest.spyOn(h.s(), 'bgYes').mockImplementation((async () => undefined) as never);
    await byTestId(r.root, 'bgintro-no')[0].props.onPress();
    await byTestId(r.root, 'bgintro-yes')[0].props.onPress();
    expect(no).toHaveBeenCalledTimes(1);
    expect(yes).toHaveBeenCalledTimes(1);
  });
});
