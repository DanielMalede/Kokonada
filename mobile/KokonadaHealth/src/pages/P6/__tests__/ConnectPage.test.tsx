import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider.tsx';
import { createCopyPort } from '../../../design/v2/copy/CopyPort.ts';
import { CopyProvider } from '../../../design/v2/copy/useCopy.ts';
import { DIALOG_GUARD_MS } from '../../../design/v2/components/Dialog/Dialog.tsx';
import { CATALOG_EN } from '../../../i18n/catalog.en.ts';
import { TEST_BUILD_DRAFT_EN } from '../../../i18n/testBuildDraft.en.ts';
import { draftHeldText } from '../../../app/testBuildCopy.ts';
import { HeldTextProvider } from '../../../design/v2/components/ReservedSlot/heldText.tsx';
import { createFakeConnect, type FakeConnect, type FakeConnectOptions } from '../../../design/lab/pages/P6/fakes.ts';
import { P6_COPY_SPEC, P6_NEUTRAL_KEYS } from '../copy/keys.ts';
import { ConnectPage, GESTURE_BAR_CLEARANCE, type ConnectMode } from '../ConnectPage.tsx';
import { RELATIVE_TICK_MS } from '../relativeTime.ts';

// ProgressText fades through reanimated; the shared mock has no Easing, so this file carries the stateful fake the
// Dialog's own test carries: a shared value that holds what is written to it.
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
    useAnimatedStyle: (updater: () => Record<string, unknown>) => updater(),
    withTiming: (toValue: number) => toValue,
    Easing: { bezier: () => (t: number) => t },
  };
});

// A native-driver fade never reports its end under jest: this fake lands it at once and reports finished, so the
// Dialog's open guard runs its real DIALOG_GUARD_MS after it.
beforeEach(() => {
  jest.spyOn(Animated, 'timing').mockImplementation((value, config) => ({
    start: (cb?: (r: { finished: boolean }) => void) => {
      (value as Animated.Value).setValue(config.toValue as number);
      cb?.({ finished: true });
    },
    stop: () => undefined,
    reset: () => undefined,
  }) as unknown as Animated.CompositeAnimation);
});
afterEach(() => jest.restoreAllMocks());

const P6_TIME_KEYS = ['body.age'] as const;
const P6_EN = {
  ...Object.fromEntries(P6_NEUTRAL_KEYS.map((k) => [k, CATALOG_EN[k]])),
  ...Object.fromEntries(P6_TIME_KEYS.map((k) => [k, TEST_BUILD_DRAFT_EN[k]])),
};
const PORT = createCopyPort({
  spec: { ...P6_COPY_SPEC, ...Object.fromEntries(P6_TIME_KEYS.map((k) => [k, { class: 'N' as const }])) },
  catalogs: { en: P6_EN },
});
const HELD = draftHeldText(TEST_BUILD_DRAFT_EN);

type Node = ReactTestRenderer.ReactTestInstance;
const settle = async (ms = 0) => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
};

interface MountExtra {
  /** Mount the test build's HeldTextProvider (the draft words fill the held slots). */
  readonly held?: boolean;
  readonly insets?: { top: number; bottom: number };
  readonly now?: () => number;
}

async function mount(mode: ConnectMode, o: FakeConnectOptions = {}, extra: MountExtra = {}) {
  const fake: FakeConnect = createFakeConnect(o);
  const onResolve = jest.fn();
  const onBack = jest.fn();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <CopyProvider port={PORT}>
          <HeldTextProvider lookup={extra.held ? HELD : () => null}>
          <ConnectPage
            {...(extra.insets ? { insets: extra.insets } : {})}
            {...(extra.now ? { now: extra.now } : {})}
            mode={mode}
            integrations={fake.integrations}
            extras={fake.extras}
            consent={fake.consent}
            connection={fake.connection}
            links={fake.links}
            motion={fake.motion}
            lifecycle={fake.lifecycle}
            incoming={fake.incoming}
            onResolve={onResolve}
            onBack={onBack}
          />
          </HeldTextProvider>
        </CopyProvider>
      </DirectionProvider>,
    );
  });
  await settle();
  // The outermost element carrying the id (a component passes its testID down to its host view).
  const byId = (id: string): Node[] => tree.root.findAll((n) => n.props.testID === id && typeof n.type !== 'string', { deep: false });
  const press = async (id: string) => {
    const [n] = byId(id);
    if (!n) throw new Error(`no ${id}`);
    await act(async () => { n.props.onPress(); });
    await settle();
  };
  const texts = () => tree.root.findAll((n) => (n.type as unknown) === 'Text').map((n) => [n.props.children].flat().join('')).join('|');
  return { fake, onResolve, onBack, tree, byId, press, texts };
}

describe('connect mode', () => {
  it('Mood only resolves in 1 tap, with no consent ask and no OS sheet', async () => {
    const p = await mount('connect');
    expect(p.texts()).toContain('Choose how to begin');
    await p.press('p6.moodOnly.row');
    expect(p.onResolve).toHaveBeenCalledWith('moodOnly');
    expect(p.onResolve).toHaveBeenCalledTimes(1);
    expect(p.fake.log.filter((l) => l.startsWith('consent') || l === 'hc.sheet')).toEqual([]);
  });

  it('Health Connect: the consent ask first, then exactly one sheet; connected resolves after the hold', async () => {
    const p = await mount('connect');
    await p.press('p6.hc.row');
    expect(p.fake.log.filter((l) => l !== 'status')).toEqual(['consent.connectHealth', 'hc.sheet']);
    expect(p.onResolve).not.toHaveBeenCalled();
    await settle(1700);
    expect(p.onResolve).toHaveBeenCalledWith('source');
  });

  it('a declined consent never opens the sheet and resolves nothing', async () => {
    const p = await mount('connect', { consentOutcome: 'declined' });
    await p.press('p6.hc.row');
    expect(p.fake.log).not.toContain('hc.sheet');
    await settle(1700);
    expect(p.onResolve).not.toHaveBeenCalled();
  });

  it('unknown and unavailable never lead to an OS ask (RA-95, RA-134)', async () => {
    for (const consentOutcome of ['unknown', 'unavailable'] as const) {
      const p = await mount('connect', { consentOutcome });
      await p.press('p6.hc.row');
      expect(p.fake.log).not.toContain('hc.sheet');
    }
  });

  it('a double Set up makes one consent request (single-flight)', async () => {
    const p = await mount('connect');
    const [row] = p.byId('p6.hc.row');
    await act(async () => { row.props.onPress(); row.props.onPress(); });
    await settle();
    expect(p.fake.log.filter((l) => l === 'consent.connectHealth')).toHaveLength(1);
  });

  it('a partial grant keeps the page: Some data shared, nothing resolved', async () => {
    const p = await mount('connect', { sheet: 'partial' });
    await p.press('p6.hc.row');
    await settle(1700);
    expect(p.texts()).toContain('Some data shared');
    expect(p.onResolve).not.toHaveBeenCalled();
  });

  it('an empty answer: both ways forward (RA-107)', async () => {
    const p = await mount('integrations', { sheet: 'none' });
    await p.press('p6.hc.action.setUp');
    expect(p.texts()).toContain('Health Connect didn\'t share anything.');
    expect(p.byId('p6.hc.action.setUp')).toHaveLength(1);
    expect(p.byId('p6.hc.action.openHealthConnect')).toHaveLength(1);
  });

  it('a hold whose epoch moved resolves nothing (RA-94)', async () => {
    const p = await mount('connect');
    await p.press('p6.hc.row');
    p.fake.setEpoch(2);
    await settle(1700);
    expect(p.onResolve).not.toHaveBeenCalled();
  });

  it('the strap: consent, then the disclosure; back or Not now makes 0 chooser calls (CMP-078)', async () => {
    const p = await mount('connect');
    await p.press('p6.strap.row');
    expect(p.fake.log).toContain('consent.pairStrap');
    const [dialog] = p.byId('p6.dialog.strapDisclosure');
    expect(dialog.props.visible).toBe(true);
    await settle(DIALOG_GUARD_MS + 50);
    await act(async () => { dialog.props.dismiss.onPress(); });
    await settle();
    expect(p.fake.log).not.toContain('strap.chooser');
  });

  it('the strap: Continue makes exactly 1 chooser call; the first reading resolves after the hold, with no /watch', async () => {
    const p = await mount('connect');
    await p.press('p6.strap.row');
    const [dialog] = p.byId('p6.dialog.strapDisclosure');
    await act(async () => { dialog.props.confirm.onPress(); });
    await settle();
    expect(p.fake.log.filter((l) => l === 'strap.chooser')).toHaveLength(1);
    await settle(1700);
    expect(p.onResolve).toHaveBeenCalledWith('source');
  });

  it('with no pairing path bound, the strap row says Not yet available and a tap asks nothing', async () => {
    const p = await mount('connect', { strapAvailable: false });
    expect(p.texts()).not.toContain('Not yet available'); // no status before an outcome exists (QA-144)
    await p.press('p6.strap.row');
    expect(p.texts()).toContain('Not yet available');
    expect(p.fake.log.filter((l) => l !== 'status')).toEqual([]);
    expect(p.byId('p6.dialog.strapDisclosure')[0].props.visible).toBe(false);
  });

  it('a chooser that finds nothing: the outcome and Try again, nothing resolved', async () => {
    const p = await mount('integrations', { chooser: 'noneFound' });
    await p.press('p6.strap.action.pair');
    const [dialog] = p.byId('p6.dialog.strapDisclosure');
    await act(async () => { dialog.props.confirm.onPress(); });
    await settle();
    expect(p.texts()).toContain('No strap was found nearby.');
    expect(p.byId('p6.strap.action.retry')).toHaveLength(1);
  });
});

describe('integrations mode', () => {
  it('back pops', async () => {
    const p = await mount('integrations');
    await p.press('topBar.back');
    expect(p.onBack).toHaveBeenCalledTimes(1);
  });

  it('a full grant shows Connected, the read Toggle and Manage access; the Toggle writes the switch', async () => {
    const p = await mount('integrations', { grant: 'all' });
    expect(p.texts()).toContain('Connected');
    const [toggle] = p.byId('p6.hc.read');
    expect(toggle.props.value).toBe(true);
    await act(async () => { toggle.props.onChange(false); });
    await settle();
    expect(p.fake.log).toContain('hc.read=0');
    expect(p.byId('p6.hc.read')[0].props.value).toBe(false);
    expect(p.texts()).toContain('Not reading');
    expect(p.byId('p6.hc.manage')).toHaveLength(1);
  });

  it('Health Connect not installed: Get Health Connect opens the store', async () => {
    const p = await mount('integrations', { availability: 'notInstalled' });
    await p.press('p6.hc.action.getHealthConnect');
    expect(p.fake.log).toContain('hc.store');
  });

  it('Spotify (test-build switch on): Connect mints one ct; the return confirmed by the re-pull gives one notice', async () => {
    const p = await mount('integrations');
    await p.press('p6.spotify.action.connect');
    expect(p.fake.log.filter((l) => l === 'spotify.ct')).toHaveLength(1);
    p.fake.setSpotifyConnected(true);
    await act(async () => { p.fake.deliver('kokonada://integrations?music=spotify'); });
    await settle();
    expect(p.byId('p6.notice')).toHaveLength(1);
    expect(p.texts()).toContain('is connected.');
  });

  it('a spoofed link: 1 re-pull, 0 notices (RA-106)', async () => {
    const p = await mount('integrations');
    const before = p.fake.log.filter((l) => l === 'status').length;
    p.fake.setSpotifyConnected(true);
    await act(async () => { p.fake.deliver('kokonada://integrations?music=spotify'); });
    await settle();
    expect(p.fake.log.filter((l) => l === 'status').length).toBe(before + 1);
    expect(p.byId('p6.notice')).toHaveLength(0);
  });

  it('a failed Spotify return after an attempt: the provider-neutral notice; a cancel is silent', async () => {
    const p = await mount('integrations');
    await p.press('p6.spotify.action.connect');
    await act(async () => { p.fake.deliver('kokonada://integrations?error=spotify_access_denied'); });
    await settle();
    expect(p.byId('p6.notice')).toHaveLength(0);
    await p.press('p6.spotify.action.connect');
    await act(async () => { p.fake.deliver('kokonada://integrations?error=spotify_failed'); });
    await settle();
    expect(p.texts()).toContain('That connection wasn\'t completed.');
  });

  it('Spotify linked: Disconnect asks first; a failed disconnect says so and follows the server', async () => {
    const p = await mount('integrations', {
      status: { garmin: { linked: false }, spotifyConnected: true, youtubeConnected: false },
      disconnectSpotify: { ok: false, code: 'x' },
    });
    await p.press('p6.spotify.action.disconnect');
    expect(p.fake.log).not.toContain('spotify.delete');
    const [dialog] = p.byId('p6.dialog.disconnectSpotify');
    expect(dialog.props.visible).toBe(true);
    await act(async () => { dialog.props.confirm.onPress(); });
    await settle();
    expect(p.fake.log.filter((l) => l === 'spotify.delete')).toHaveLength(1);
    expect(p.texts()).toContain('Spotify is still connected. Try again.');
  });

  it('YouTube is status only: Not yet available, no action', async () => {
    const p = await mount('integrations');
    expect(p.byId('p6.youtube.status')).toHaveLength(1);
    expect(p.tree.root.findAll((n) => typeof n.props.testID === 'string' && n.props.testID.startsWith('p6.youtube.action')).length).toBe(0);
  });

  it('unreachable: Spotify says Status unavailable and needs-reach, its network actions hidden', async () => {
    const p = await mount('integrations', { connection: { status: 'down', cause: 'network', retryAfterMs: null } });
    expect(p.texts()).toContain('Available when Kokonada can be reached.');
    expect(p.byId('p6.spotify.action.connect')).toHaveLength(0);
  });

  it('a failed first read: Status unavailable with Try again, never empty (QA-003)', async () => {
    const p = await mount('integrations', { status: 'fail' });
    expect(p.texts()).toContain('Connections didn\'t load.');
    expect(p.texts()).toContain('Status unavailable');
  });

  it('the Garmin block is absent in this build (CA-B3W2-04)', async () => {
    const p = await mount('integrations');
    expect(p.tree.root.findAll((n) => typeof n.props.testID === 'string' && n.props.testID.includes('garmin'))).toHaveLength(0);
    expect(p.fake.log).not.toContain('garmin.ct');
  });

  it('the strap Disconnect asks first, then forgets the device once', async () => {
    const p = await mount('integrations', { strap: { state: 'receiving', label: 'Polar H10', lastSignalAt: 1 } });
    expect(p.texts()).toContain('Polar H10');
    await p.press('p6.strap.action.disconnect');
    const [dialog] = p.byId('p6.dialog.disconnectStrap');
    await act(async () => { dialog.props.confirm.onPress(); dialog.props.confirm.onPress(); });
    await settle();
    expect(p.fake.log.filter((l) => l === 'strap.forget')).toHaveLength(1);
  });

  it('the privacy link opens the reader', async () => {
    const p = await mount('integrations');
    await p.press('p6.privacy');
    expect(p.fake.log).toContain('legal.privacy');
  });
});


// ---- Round 2 (test build 3941e95): equal choices, one action per row, the real state, live time -----------------------

const flat = (n: Node): Record<string, unknown> => StyleSheet.flatten(n.props.style) as Record<string, unknown>;
const host = (tree: ReactTestRenderer.ReactTestRenderer, id: string): Node =>
  tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id)[0]!;
const hostIds = (tree: ReactTestRenderer.ReactTestRenderer): string[] =>
  tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props.testID === 'string').map((n) => n.props.testID as string);

describe('connect mode: equal choices (REG-068, REG-036, QA-144)', () => {
  const IDS = ['moodOnly', 'hc', 'strap'] as const;

  it('each choice is one identical two-line ListRow of 72 dp: name line, description line, one trailing mark', async () => {
    const p = await mount('connect', {}, { held: true });
    const heights = IDS.map((id) => flat(host(p.tree, `p6.${id}.row`)).minHeight);
    expect(heights).toEqual([72, 72, 72]);
    // The same parts in the same order, each id swapped out: nothing one choice has that another lacks.
    const parts = (id: string) => hostIds(p.tree).filter((t) => t.startsWith(`p6.${id}.row`)).map((t) => t.replace(`p6.${id}.`, ''));
    expect(parts('hc')).toEqual(parts('moodOnly'));
    expect(parts('strap')).toEqual(parts('moodOnly'));
    for (const id of IDS) {
      expect(hostIds(p.tree)).toContain(`p6.${id}.row.supporting`);
      expect(hostIds(p.tree)).toContain(`p6.${id}.row.trailing`);
    }
  });

  it('Mood only comes first, then Health Connect, then the strap', async () => {
    const p = await mount('connect', {}, { held: true });
    const order = hostIds(p.tree).filter((t) => /^p6\.(moodOnly|hc|strap)\.row$/.test(t));
    expect(order).toEqual(['p6.moodOnly.row', 'p6.hc.row', 'p6.strap.row']);
  });

  it('no status, no StatusMark and no action button before any outcome exists; none is preselected', async () => {
    const p = await mount('connect', {}, { held: true });
    const ids = hostIds(p.tree);
    expect(ids.filter((t) => t.includes('.status') || t.includes('statusMark') || t.includes('.action'))).toEqual([]);
    for (const id of IDS) expect(p.byId(`p6.${id}.row`)[0].props.accessibilityState).toBeUndefined();
    // The unavailable strap and the not-connected Health Connect say nothing until a person chooses them.
    expect(p.texts()).not.toContain('Not connected');
    expect(p.texts()).not.toContain('Not yet available');
  });

  it('no idle motion on any one choice: nothing animates until a tap', async () => {
    const p = await mount('connect', {}, { held: true });
    const animating = p.tree.root.findAll((n) => typeof n.props.testID === 'string' && /progress|pulse|breath/i.test(n.props.testID));
    expect(animating).toEqual([]);
  });

  it('after a choice is tried its outcome shows under it, with a StatusMark', async () => {
    const p = await mount('connect', { consentOutcome: 'declined' }, { held: true });
    await p.press('p6.hc.row');
    expect(hostIds(p.tree)).toContain('p6.hc.status');
    expect(p.texts()).toContain('Not connected');
    // The other two stay bare.
    expect(hostIds(p.tree)).not.toContain('p6.strap.status');
    expect(hostIds(p.tree)).not.toContain('p6.moodOnly.status');
  });

  it('the page clears the system gesture bar: the bottom is never below the gesture clearance, even with a zero inset', async () => {
    const p = await mount('connect', {}, { held: true, insets: { top: 0, bottom: 0 } });
    const [column] = p.tree.root.findAll((n) => n.props.testID === 'p6.connect.column' && typeof n.type === 'string');
    expect(flat(column).paddingBottom as number).toBeGreaterThanOrEqual(GESTURE_BAR_CLEARANCE);
    const q = await mount('integrations', {}, { held: true, insets: { top: 0, bottom: 0 } });
    const [column2] = q.tree.root.findAll((n) => n.props.testID === 'p6.integrations.column' && typeof n.type === 'string');
    expect(flat(column2).paddingBottom as number).toBeGreaterThanOrEqual(GESTURE_BAR_CLEARANCE);
  });

  it('a larger measured inset is kept, never lowered to the floor', async () => {
    const p = await mount('connect', {}, { held: true, insets: { top: 0, bottom: 48 } });
    const [column] = p.tree.root.findAll((n) => n.props.testID === 'p6.connect.column' && typeof n.type === 'string');
    expect(flat(column).paddingBottom).toBe(48);
  });
});

describe('integrations mode: one action per row, the real state, the description under the name', () => {
  it('connected Spotify offers Disconnect only, never Connect beside it (E2E #89)', async () => {
    const p = await mount('integrations', { status: { garmin: { linked: false }, spotifyConnected: true, youtubeConnected: false } });
    expect(p.byId('p6.spotify.action.disconnect')).toHaveLength(1);
    expect(p.byId('p6.spotify.action.connect')).toHaveLength(0);
  });

  it('not-connected Spotify offers Connect only', async () => {
    const p = await mount('integrations');
    expect(p.byId('p6.spotify.action.connect')).toHaveLength(1);
    expect(p.byId('p6.spotify.action.disconnect')).toHaveLength(0);
  });

  it('after a disconnect the action follows the adapter: Connect appears, Disconnect goes', async () => {
    const p = await mount('integrations', { status: { garmin: { linked: false }, spotifyConnected: true, youtubeConnected: false } });
    await p.press('p6.spotify.action.disconnect');
    const [dialog] = p.byId('p6.dialog.disconnectSpotify');
    await act(async () => { dialog.props.confirm.onPress(); });
    await settle();
    expect(p.byId('p6.spotify.action.disconnect')).toHaveLength(0);
    expect(p.byId('p6.spotify.action.connect')).toHaveLength(1);
  });

  it('two actions on one row are two separate buttons with room between them, never one run of text', async () => {
    const p = await mount('integrations', { strap: { state: 'lost', label: 'Polar H10', lastSignalAt: 1 } });
    const retry = p.byId('p6.strap.action.retry');
    const disconnect = p.byId('p6.strap.action.disconnect');
    expect(retry).toHaveLength(1);
    expect(disconnect).toHaveLength(1);
    const slots = p.tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props.testID === 'string' && n.props.testID.startsWith('p6.strap.actionSlot.'));
    expect(slots).toHaveLength(2);
    for (const slot of slots) expect(flat(slot).marginEnd as number).toBeGreaterThan(0);
  });

  it('the description sits under the name: the row carries it as its second line, with no slot above the row', async () => {
    const p = await mount('integrations', {}, { held: true });
    const ids = hostIds(p.tree);
    expect(ids.indexOf('p6.hc.row.label')).toBeGreaterThan(-1);
    expect(ids.indexOf('p6.hc.row.supporting')).toBeGreaterThan(ids.indexOf('p6.hc.row.label'));
    expect(ids.indexOf('p6.strap.row.supporting')).toBeGreaterThan(ids.indexOf('p6.strap.row.label'));
    expect(ids).not.toContain('p6.held.connect.hc.desc');
    expect(ids).not.toContain('p6.held.connect.strap.desc');
  });

  it('without the draft words, the held slot still holds the description, under the row, not above it', async () => {
    const p = await mount('integrations');
    const ids = hostIds(p.tree);
    expect(ids.indexOf('p6.held.connect.hc.desc')).toBeGreaterThan(ids.indexOf('p6.hc.row.label'));
  });
});

describe('Last signal, live', () => {
  const MIN = 60_000;
  it('the strap shows how long ago the last reading was, in the page-local formatter', async () => {
    let clock = 10 * MIN;
    const p = await mount('integrations', { strap: { state: 'receiving', label: 'Polar H10', lastSignalAt: 7 * MIN } }, { held: true, now: () => clock });
    expect(p.texts()).toContain('Last signal');
    expect(p.texts()).toMatch(/3\W*minutes ago/);
    expect(clock).toBe(10 * MIN);
  });

  it('it moves with the clock, without a reload', async () => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'nextTick', 'setImmediate', 'queueMicrotask'] });
    try {
      let clock = 10 * MIN;
      const p = await mount('integrations', { strap: { state: 'receiving', label: 'Polar H10', lastSignalAt: 7 * MIN } }, { held: true, now: () => clock });
      expect(p.texts()).toMatch(/3\W*minutes ago/);
      clock = 12 * MIN;
      await act(async () => { jest.advanceTimersByTime(RELATIVE_TICK_MS); });
      expect(p.texts()).toMatch(/5\W*minutes ago/);
    } finally {
      jest.useRealTimers();
    }
  });

  it('no reading yet: no time line at all', async () => {
    const p = await mount('integrations', { strap: { state: 'lost', label: 'Polar H10', lastSignalAt: null } }, { held: true, now: () => MIN });
    expect(p.texts()).not.toContain('Last signal');
  });

  it('a Health Connect row shows no "Last read": the port has no such time to tell', async () => {
    const p = await mount('integrations', { grant: 'all' }, { held: true });
    expect(p.texts()).not.toContain('Last read');
  });
});
