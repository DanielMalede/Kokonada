// P11 · Sign-in (B1 P11 spec S.1, S.2, X; charter §3, §4, §7): the page over the stateful fake sign-in port.
//
// BrandMark is the P12 lane's (src/design/v2/components/BrandMark/BrandMark.tsx), not in this worktree yet: a virtual
// stub stands in for it, decorative and hidden as its spec says, so this lane is green alone.

import React from 'react';
import { AccessibilityInfo, BackHandler, Linking, StyleSheet, View } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { CopyProvider } from '../../../design/v2/copy/useCopy.ts';
import { createCopyPort, type CopyPort } from '../../../design/v2/copy/CopyPort.ts';
import { createDraftCopyPort } from '../../../app/testBuildCopy.ts';
import { TEST_BUILD_DRAFT_EN } from '../../../i18n/testBuildDraft.en.ts';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider.tsx';
import { Checkbox, GoogleSignInButton, LegalLinks, ProgressText, ReservedSlot, ScreenFrame } from '../../../design/v2/components';
import { Sheet } from '../../../design/v2/components/Sheet/Sheet.tsx';
import { InlineNotice } from '../../../design/v2/components/InlineNotice';
import { Well } from '../../../design/v2/components/Well';
import { CATALOG_EN } from '../../../i18n/catalog.en.ts';
import { createFakeSignInPort, type FakeSignInPort } from '../fakeSignInPort.ts';
import { P11_COPY } from '../copy/keys.ts';
import { SignInPage, type SignInPageProps } from '../SignInPage.tsx';

jest.mock(
  '../../../design/v2/components/BrandMark/BrandMark.tsx',
  () => {
    const { View: RNView } = jest.requireActual('react-native');
    return { BrandMark: () => <RNView testID="brandMark" accessible={false} importantForAccessibility="no-hide-descendants" /> };
  },
  { virtual: true },
);

// A stateful fake of the part of Reanimated the box, the Well and ProgressText use, as their own suites have it.
jest.mock('react-native-reanimated', () => {
  const { useRef } = require('react');
  const RNView = require('react-native').View;
  return {
    __esModule: true,
    default: { View: RNView },
    View: RNView,
    useSharedValue: (initial: number) => {
      const ref = useRef(null as null | { value: number });
      if (ref.current === null) ref.current = { value: initial };
      return ref.current;
    },
    useAnimatedStyle: (updater: () => Record<string, unknown>) => {
      const live = {};
      for (const key of Object.keys(updater())) Object.defineProperty(live, key, { enumerable: true, get: () => updater()[key] });
      return live;
    },
    withTiming: (toValue: number) => toValue,
    Easing: { bezier: () => (t: number) => t },
  };
});

const IMAGES = {
  light: { uri: 'google_signin_pill_light.png', width: 180, height: 40 },
  dark: { uri: 'google_signin_pill_dark.png', width: 180, height: 40 },
};

const nKeys = Object.keys(P11_COPY).filter((k) => P11_COPY[k as keyof typeof P11_COPY].class === 'N');
const COPY = createCopyPort({
  spec: P11_COPY,
  catalogs: { en: Object.fromEntries(nKeys.map((k) => [k, CATALOG_EN[k] as string])) },
  mode: 'strict',
});

const HELD = COPY as unknown as CopyPort;
// The test build's port: the draft overlay over the same spec (the composition's wrapCopy), so the terms label resolves.
const DRAFT = createDraftCopyPort(HELD, { ...TEST_BUILD_DRAFT_EN, 'legal.reader.close': 'Close' }, { mode: 'strict' });
// Only the label drafted: the terms link and its reader stay held.
const LABEL_ONLY = createDraftCopyPort(HELD, { 'signIn.terms.label': TEST_BUILD_DRAFT_EN['signIn.terms.label']! }, { mode: 'strict' });

let clock = 0;
const now = () => clock;

function advance(ms: number) {
  act(() => {
    clock += ms;
    jest.advanceTimersByTime(ms);
  });
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
}

function mount(port: FakeSignInPort, overrides: Partial<SignInPageProps> = {}, copy: CopyPort = LABEL_ONLY) {
  const openLegalDoc = jest.fn();
  const exit = jest.fn();
  const props: SignInPageProps = {
    signIn: port,
    openLegalDoc,
    exit,
    googleImages: IMAGES,
    tier: 'full',
    insets: { top: 0, bottom: 0 },
    focused: true,
    now,
    ...overrides,
  };
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <CopyProvider port={copy}>
        <DirectionProvider direction="abyss" face="dark">
          <SignInPage {...props} />
        </DirectionProvider>
      </CopyProvider>,
    );
  });
  const one = <P,>(type: React.ComponentType<P>) => r.root.findByType(type as React.ComponentType<unknown>);
  const well = () => one(Well);
  const box = () => one(Checkbox);
  const google = () => one(GoogleSignInButton);
  const tick = (next = true) => act(() => box().props.onChange(next));
  const press = () => act(() => google().props.onPress());
  const notices = () => r.root.findAllByType(InlineNotice);
  return { r, props, openLegalDoc, exit, well, box, google, tick, press, notices, unmount: () => act(() => r.unmount()) };
}

let announce: jest.SpyInstance;

beforeEach(() => {
  jest.useFakeTimers();
  clock = 1_000_000;
  // jest.setup's AccessibilityInfo is already a jest.fn, which spyOn returns as is: clear its calls per test.
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  announce.mockClear();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('P11 · idle', () => {
  it('unticked: the terms hint holds the button place, the box is never pre-ticked, no status', () => {
    const v = mount(createFakeSignInPort({ now }));
    expect(v.box().props.checked).toBe(false);
    expect(v.well().props).toMatchObject({ actionShown: false, hint: CATALOG_EN['signIn.terms.hint'], host: 'button', hintAlign: 'start' });
    expect(v.notices()).toHaveLength(0);
    expect(v.r.root.findAllByType(ProgressText)).toHaveLength(0);
    v.unmount();
  });

  it('every R key renders held (no regulated text), at its budget', () => {
    const v = mount(createFakeSignInPort({ now }), {}, HELD);
    const held = v.r.root.findAllByType(ReservedSlot).map((s) => s.props.id as string);
    for (const k of ['signIn.tagline', 'signIn.notice.firstLayer.who', 'signIn.notice.firstLayer.recipients', 'signIn.notice.firstLayer.choice', 'signIn.parental', 'signIn.terms.label']) {
      expect(held).toContain(k);
    }
    const who = v.r.root.findAllByType(ReservedSlot).find((s) => s.props.id === 'signIn.notice.firstLayer.who');
    expect(who?.props).toMatchObject({ kind: 'heldCopy', role: 'legal', lines: 9, lines2x: 17 });
    v.unmount();
  });

  it('the wordmark is the header, bidi-isolated', () => {
    const v = mount(createFakeSignInPort({ now }));
    const header = v.r.root.find((n) => n.props.accessibilityRole === 'header' && typeof n.type === 'string');
    expect(header.props.children).toBe('⁨Kokonada⁩');
    v.unmount();
  });

  it('ticked: the Google button in the Well, named "Sign in with Google"', () => {
    const v = mount(createFakeSignInPort({ now }));
    v.tick();
    expect(v.box().props.checked).toBe(true);
    expect(v.well().props.actionShown).toBe(true);
    expect(v.google().props).toMatchObject({ label: 'Sign in with Google', images: IMAGES, busy: false });
    v.unmount();
  });
});

describe('P11 · a press (QA-176)', () => {
  it('unticked, and during a held hide after an untick: 0 Google calls', () => {
    const port = createFakeSignInPort({ now });
    const v = mount(port);
    v.press();
    v.tick(true);
    v.tick(false); // the Well holds the button for well.hold; it stays pressable, the page refuses
    v.press();
    expect(port.googleCalls).toHaveLength(0);
    v.unmount();
  });

  it('ticked: one start with the catalog language; busy until the outcome, the words after 400 ms', async () => {
    const port = createFakeSignInPort({ now });
    const v = mount(port);
    v.tick();
    v.press();
    expect(port.googleCalls).toEqual([{ language: 'en' }]);
    expect(v.google().props.busy).toBe(true);
    expect(v.box().props.busy).toBe(true);
    const progress = v.r.root.findByType(ProgressText);
    expect(progress.props).toMatchObject({ label: 'Signing in…', align: 'start' });
    v.press(); // a second press in flight: no second Google step (RA-166 hole 3)
    expect(port.googleCalls).toHaveLength(1);
    act(() => port.settle({ type: 'signedIn', stage: 'exchange' }));
    await flush();
    expect(v.google().props.busy).toBe(false);
    expect(v.notices()).toHaveLength(0);
    v.unmount();
  });

  it('inProgress keeps what shows, silently', async () => {
    const port = createFakeSignInPort({ now });
    const v = mount(port);
    v.tick();
    v.press();
    act(() => port.settle({ type: 'inProgress' }));
    await flush();
    expect(v.notices()).toHaveLength(0);
    expect(v.box().props.checked).toBe(true);
    v.unmount();
  });
});

describe('P11 · exchange-stage errors (item 94)', () => {
  it.each([
    ['network', 'signIn.error.network'],
    ['noEmail', 'signIn.error.noEmail'],
    ['server', 'signIn.error.server'],
    ['rejected', 'signIn.error.rejected'],
    ['unknown', 'signIn.error.generic'],
    ['termsOutdated', 'signIn.error.termsOutdated'],
    ['attestationRequired', 'signIn.error.attestationRequired'],
  ] as const)('%s: its notice, announced once, the tick kept', async (kind, key) => {
    const port = createFakeSignInPort({ now });
    const v = mount(port);
    v.tick();
    v.press();
    act(() => port.settle({ type: 'failed', stage: 'exchange', kind }));
    await flush();
    expect(v.notices().map((n) => n.props.body)).toEqual([CATALOG_EN[key]]);
    expect(v.box().props.checked).toBe(true);
    expect(v.well().props.actionShown).toBe(true);
    expect(announce.mock.calls.filter(([m]) => m === CATALOG_EN[key])).toHaveLength(1);
    v.unmount();
  });

  it('a new press clears the notice', async () => {
    const port = createFakeSignInPort({ now });
    const v = mount(port);
    v.tick();
    v.press();
    act(() => port.settle({ type: 'failed', stage: 'exchange', kind: 'server' }));
    await flush();
    v.press();
    expect(v.notices()).toHaveLength(0);
    v.unmount();
  });

  it('a late outcome after unmount draws nothing', async () => {
    const port = createFakeSignInPort({ now });
    const v = mount(port);
    v.tick();
    v.press();
    v.unmount();
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    act(() => port.settle({ type: 'failed', stage: 'exchange', kind: 'server' }));
    await flush();
    expect(error).not.toHaveBeenCalled();
  });
});

describe('P11 · the rate-limit wait (F-WAIT B, RA-160, RA-170)', () => {
  it('900 s: 15 minutes, the wait hint, a press makes 0 Google calls; untick and re-tick; the end returns the button', async () => {
    const port = createFakeSignInPort({ now });
    const v = mount(port);
    v.tick();
    v.press();
    act(() => port.settle({ type: 'failed', stage: 'exchange', kind: 'rateLimited', retryAfterSec: 900 }));
    await flush();
    expect(v.notices().map((n) => n.props.body)).toEqual([COPY.text('signIn.error.rateLimited', { minutes: 15 })]);
    expect(COPY.text('signIn.error.rateLimited', { minutes: 15 })).toContain('15');
    expect(v.well().props).toMatchObject({ actionShown: false, hint: CATALOG_EN['signIn.wait.hint'] });
    v.press();
    expect(port.googleCalls).toHaveLength(1);
    v.tick(false);
    expect(v.well().props.hint).toBe(CATALOG_EN['signIn.terms.hint']);
    v.tick(true);
    expect(v.well().props.hint).toBe(CATALOG_EN['signIn.wait.hint']);
    advance(900_000 + 10);
    expect(v.notices()).toHaveLength(0);
    expect(v.well().props.actionShown).toBe(true);
    expect(announce.mock.calls.filter(([m]) => m === CATALOG_EN['signIn.wait.over'])).toHaveLength(1);
    v.press();
    expect(port.googleCalls).toHaveLength(2);
    v.unmount();
  });

  it('no usable wait: rateLimitedLater and a 60 s hold', async () => {
    const port = createFakeSignInPort({ now });
    const v = mount(port);
    v.tick();
    v.press();
    act(() => port.settle({ type: 'failed', stage: 'exchange', kind: 'rateLimited' }));
    await flush();
    expect(v.notices().map((n) => n.props.body)).toEqual([CATALOG_EN['signIn.error.rateLimitedLater']]);
    advance(59_000);
    expect(v.well().props.actionShown).toBe(false);
    advance(1_100);
    expect(v.well().props.actionShown).toBe(true);
    v.unmount();
  });

  it('remount inside the wait: unticked with the terms hint, then the wait hint and no notice; 0 Google calls', async () => {
    const port = createFakeSignInPort({ now });
    const first = mount(port);
    first.tick();
    first.press();
    act(() => port.settle({ type: 'failed', stage: 'exchange', kind: 'rateLimited', retryAfterSec: 120 }));
    await flush();
    first.unmount();
    const v = mount(port);
    expect(v.box().props.checked).toBe(false);
    expect(v.well().props.hint).toBe(CATALOG_EN['signIn.terms.hint']);
    v.tick();
    expect(v.well().props).toMatchObject({ actionShown: false, hint: CATALOG_EN['signIn.wait.hint'] });
    expect(v.notices()).toHaveLength(0);
    v.press();
    expect(port.googleCalls).toHaveLength(1);
    advance(120_010);
    expect(v.well().props.actionShown).toBe(true);
    v.unmount();
  });
});

describe('P11 · links, back and focus', () => {
  it('the privacy link opens the in-app reader, never openURL', () => {
    const openURL = jest.spyOn(Linking, 'openURL');
    const v = mount(createFakeSignInPort({ now }));
    const links = v.r.root.findByType(LegalLinks);
    expect(links.props.items.map((i: { doc: string }) => i.doc)).toEqual(['privacy']);
    act(() => links.props.onOpen('privacy'));
    expect(v.openLegalDoc).toHaveBeenCalledWith('privacy');
    expect(openURL).not.toHaveBeenCalled();
    v.unmount();
  });

  it('hardware back while focused dispatches the exit, then lets the default run', () => {
    const add = jest.spyOn(BackHandler, 'addEventListener');
    const v = mount(createFakeSignInPort({ now }));
    const handler = add.mock.calls.find(([name]) => name === 'hardwareBackPress')?.[1] as () => boolean;
    expect(handler).toBeDefined();
    let handled = true;
    act(() => {
      handled = handler();
    });
    expect(handled).toBe(false);
    expect(v.exit).toHaveBeenCalledWith('back');
    v.unmount();
  });

  it('no back listener while not focused (the reader above it pops itself)', () => {
    const add = jest.spyOn(BackHandler, 'addEventListener');
    const v = mount(createFakeSignInPort({ now }), { focused: false });
    expect(add.mock.calls.filter(([name]) => name === 'hardwareBackPress')).toHaveLength(0);
    v.unmount();
  });

  it('the focus stops sit in their own rows, in the pinned order (D345-8)', () => {
    const port = createFakeSignInPort({ now });
    const v = mount(port);
    v.tick();
    const stops = v.r.root
      .findAll((n) => n.type === View && typeof n.props.testID === 'string' && n.props.testID.startsWith('p11.stop.'))
      .map((n) => n.props.testID as string);
    expect(stops).toEqual(['p11.stop.legalLinks.privacy', 'p11.stop.termsBox', 'p11.stop.googleSignIn']);
    v.unmount();
  });
});


// ── Round 2 (test build 3941e95): the terms statement, the terms link, the anchored button, the identity gap ──

const flat = (style: unknown): Record<string, unknown> => StyleSheet.flatten(style as never) as Record<string, unknown>;

describe('P11 · the terms checkbox always says what it accepts (legal, P0)', () => {
  it('resolved: the checkbox is named by the label, never empty', () => {
    const v = mount(createFakeSignInPort({ now }), {}, DRAFT);
    const name = v.r.root.findAll((n) => n.props.testID === 'p11.termsBox' && n.props.accessibilityRole === 'checkbox')[0]!.props.accessibilityLabel as string;
    expect(name).toBe(TEST_BUILD_DRAFT_EN['signIn.terms.label']);
    expect(name.trim()).not.toBe('');
    expect(v.box().props.label).toBe(name);
    v.unmount();
  });

  it('the checkbox sits in a column cell, never as the child of a row: a row gives its flex:1 label a content-sized width of 0 (the 1600 px row of E2E #88)', () => {
    const v = mount(createFakeSignInPort({ now }), {}, DRAFT);
    const cell = v.r.root.findByProps({ testID: 'p11.stop.termsBox' });
    expect(flat(cell.props.style).flexDirection ?? 'column').not.toBe('row');
    expect(flat(cell.props.style).alignSelf).toBe('stretch');
    v.unmount();
  });

  it('held: no checkbox at all, sign-in cannot start, and the reason (the hint) is shown', () => {
    const port = createFakeSignInPort({ now });
    const v = mount(port, {}, HELD);
    expect(v.r.root.findAllByType(Checkbox)).toHaveLength(0);
    expect(v.r.root.findAllByProps({ testID: 'p11.termsBox' })).toHaveLength(0);
    expect(v.well().props).toMatchObject({ actionShown: false, hint: CATALOG_EN['signIn.terms.hint'] });
    v.press();
    expect(port.googleCalls).toHaveLength(0);
    v.unmount();
  });
});

describe('P11 · the terms link and its draft reader (test build)', () => {
  const items = (v: ReturnType<typeof mount>) => v.r.root.findByType(LegalLinks).props.items as { doc: string; label: string }[];

  it('no label bound (held): the privacy link alone, as before', () => {
    const v = mount(createFakeSignInPort({ now }), {}, HELD);
    expect(items(v).map((i) => i.doc)).toEqual(['privacy']);
    v.unmount();
  });

  it('bound by the overlay: privacy then terms, the label "Terms of use"', () => {
    const v = mount(createFakeSignInPort({ now }), {}, DRAFT);
    expect(items(v)).toEqual([
      { doc: 'privacy', label: 'Privacy policy' },
      { doc: 'terms', label: 'Terms of use' },
    ]);
    v.unmount();
  });

  it('no bundled terms: the link opens a sheet marked DRAFT with no terms prose; the reader route is not asked', () => {
    const v = mount(createFakeSignInPort({ now }), { resolveLegalDoc: () => null }, DRAFT);
    expect(v.r.root.findByType(Sheet).props.visible).toBe(false);
    act(() => v.r.root.findByType(LegalLinks).props.onOpen('terms'));
    expect(v.openLegalDoc).not.toHaveBeenCalled();
    expect(v.r.root.findByType(Sheet).props.visible).toBe(true);
    const title = v.r.root.findByProps({ testID: 'p11.termsDraft.title' }).props.children;
    expect(title).toBe('DRAFT — placeholder, not the terms');
    v.unmount();
  });

  it('the sheet closes with its close button', () => {
    const v = mount(createFakeSignInPort({ now }), { resolveLegalDoc: () => null }, DRAFT);
    act(() => v.r.root.findByType(LegalLinks).props.onOpen('terms'));
    act(() => v.r.root.findByProps({ testID: 'p11.termsDraft.close' }).props.onPress());
    expect(v.r.root.findByType(Sheet).props.visible).toBe(false);
    v.unmount();
  });

  it('a bundled terms document opens P1\'s reader as before; privacy always does', () => {
    const v = mount(createFakeSignInPort({ now }), { resolveLegalDoc: () => ({}) as never }, DRAFT);
    act(() => v.r.root.findByType(LegalLinks).props.onOpen('terms'));
    expect(v.openLegalDoc).toHaveBeenCalledWith('terms');
    act(() => v.r.root.findByType(LegalLinks).props.onOpen('privacy'));
    expect(v.openLegalDoc).toHaveBeenLastCalledWith('privacy');
    v.unmount();
  });
});

describe('P11 · the button is anchored and the notice sits above it (screen 009)', () => {
  const footerOf = (v: ReturnType<typeof mount>) => v.r.root.findByProps({ testID: 'p11.footer' });

  it('the Well with the Google button and the status live in the frame\'s fixed footer, never in the scrolled content', () => {
    const v = mount(createFakeSignInPort({ now }), {}, DRAFT);
    expect(v.r.root.findByType(ScreenFrame).props.footer).toBeDefined();
    const footer = footerOf(v);
    expect(footer.findAllByType(GoogleSignInButton)).toHaveLength(1);
    const scroll = v.r.root.findByProps({ testID: 'p11.scroll' });
    expect(scroll.findAllByType(GoogleSignInButton)).toHaveLength(0);
    v.unmount();
  });

  it('a notice draws in the footer above the Well; the button stays in the footer', async () => {
    const port = createFakeSignInPort({ now });
    const v = mount(port, {}, DRAFT);
    v.tick();
    v.press();
    act(() => port.settle({ type: 'failed', stage: 'exchange', kind: 'network' }));
    await flush();
    const footer = footerOf(v);
    expect(footer.findAllByType(InlineNotice)).toHaveLength(1);
    expect(footer.findAllByType(GoogleSignInButton)).toHaveLength(1);
    const order = footer.findAll((n) => n.type === View && typeof n.props.testID === 'string' && n.props.testID.startsWith('p11.stop.')).map((n) => n.props.testID as string);
    expect(order).toEqual(['p11.stop.status', 'p11.stop.googleSignIn']);
    v.unmount();
  });
});

describe('P11 · the identity block and the first layer (screens 156-158)', () => {
  it('at least 32 dp between the identity block and the first layer', () => {
    const v = mount(createFakeSignInPort({ now }), {}, DRAFT);
    const identity = flat(v.r.root.findByProps({ testID: 'p11.identity' }).props.style);
    const gap = Number(identity.marginBottom ?? identity.paddingBottom ?? 0);
    expect(gap).toBeGreaterThanOrEqual(32);
    v.unmount();
  });

  it('the contact address in `who` is one unbreakable unit, still selectable text', () => {
    const v = mount(createFakeSignInPort({ now }), {}, DRAFT);
    const contact = v.r.root.findByProps({ testID: 'p11.who.contact' });
    expect(contact.type).toBe(View);
    const inner = contact.findAll((n) => typeof n.type === 'string' && n.type === 'Text' && n.props.selectable === true);
    expect(inner.length).toBeGreaterThan(0);
    expect(contact.findByProps({ selectable: true }).props.children).toBe('privacy@kokonada.com');
    // the address is not left in the running text
    const who = v.r.root.findByProps({ testID: 'p11.signIn.notice.firstLayer.who' });
    const running = who.findAll((n) => typeof n.type === 'string' && n.type === 'Text').flatMap((n) => [n.props.children].flat()).filter((c) => typeof c === 'string');
    expect(running.some((c) => (c as string).includes('privacy@kokonada.com') && (c as string).length > 'privacy@kokonada.com'.length)).toBe(false);
    v.unmount();
  });
});
