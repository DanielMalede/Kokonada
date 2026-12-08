import React from 'react';
import { SectionList, StyleSheet } from 'react-native';
import { act } from 'react-test-renderer';
import { LicencesView } from '../licences/LicencesView';
import { FONT_NOTICES, NOTICE_TEXTS, PACKAGE_NOTICES } from '../licences/notices.generated';
import { NATIVE_NOTICES } from '../licences/nativeNotices';
import { fakeNavigation, mountP14 } from './__fixtures__/harness';

// B3 P14 spec §2 "P14.licences", §3, §4, §5: a virtualised SectionList of three sections (fonts, packages, Android
// libraries); each row a button named for its package and licence; a tap opens one licence in the Sheet with its
// copyright lines and its full text, selectable, as an LTR block in both directions, never truncated (DSN-037).

const FSI = '⁨';
const PDI = '⁩';

describe('LicencesView', () => {
  it('a virtualised SectionList over the three sections, titled, with every notice in its section', () => {
    const view = mountP14(<LicencesView navigation={fakeNavigation()} />);
    expect(view.texts()).toContain('Open-source licences');
    const list = view.r.root.findByType(SectionList);
    const sections = list.props.sections as ReadonlyArray<{ title: string; data: readonly unknown[] }>;
    expect(sections.map((s) => s.title)).toEqual(['Fonts', 'Packages', 'Android libraries']);
    expect(sections.map((s) => s.data.length)).toEqual([FONT_NOTICES.length, PACKAGE_NOTICES.length, NATIVE_NOTICES.length]);
    // virtualised: far fewer rows are mounted than the list holds
    expect(view.allById('licences.row').length).toBeLessThan(PACKAGE_NOTICES.length);
    view.unmount();
  });

  it('each row is a button named "<name>, <licence> licence", the name LTR-isolated', () => {
    const view = mountP14(<LicencesView navigation={fakeNavigation()} />);
    const row = view.byId('licences.row.font:Heebo@3.100');
    expect(row.props.accessibilityRole).toBe('button');
    expect(row.props.accessibilityLabel).toBe(`${FSI}Heebo${PDI}, ${FSI}OFL-1.1${PDI} licence`);
    view.unmount();
  });

  it('a tap opens the licence in the Sheet: its name, its copyright lines, and its whole text, selectable, as an LTR block', () => {
    const view = mountP14(<LicencesView navigation={fakeNavigation()} />);
    act(() => view.press('licences.row.font:Heebo@3.100'));
    expect(view.byId('licences.sheet.title').props.children).toBe('Heebo');
    expect(view.byId('licences.sheet.copyright.0').props.children).toBe('Copyright 2014 The Heebo Project Authors (https://github.com/OdedEzer/heebo)');
    const body = view.byId('licences.sheet.text');
    const heebo = NOTICE_TEXTS[FONT_NOTICES.find((f) => f.name === 'Heebo')!.text];
    expect(body.props.children).toBe(heebo);
    expect(body.props.selectable).toBe(true);
    expect([body.props.numberOfLines, body.props.adjustsFontSizeToFit, body.props.maxFontSizeMultiplier]).toEqual([undefined, undefined, undefined]);
    expect(StyleSheet.flatten(view.byId('licences.sheet.block').props.style)).toMatchObject({ direction: 'ltr' });
    view.unmount();
  });

  it('close hides the Sheet; back pops the route', () => {
    const nav = fakeNavigation();
    const view = mountP14(<LicencesView navigation={nav} />);
    act(() => view.press('licences.row.font:Bellefair@1.003'));
    const sheet = () => view.r.root.find((n) => n.props.testID === 'licences.sheet' && typeof n.props.visible === 'boolean');
    expect(sheet().props.visible).toBe(true);
    act(() => view.press('licences.sheet.close'));
    expect(sheet().props.visible).toBe(false);
    act(() => view.press('licences.topBar.back'));
    expect(nav.calls).toEqual(['back']);
    view.unmount();
  });
});
