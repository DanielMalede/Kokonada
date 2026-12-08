import React from 'react';
import { Animated } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider.tsx';
import { createCopyPort } from '../../../design/v2/copy/CopyPort.ts';
import { CopyProvider } from '../../../design/v2/copy/useCopy.ts';
import { DIALOG_GUARD_MS } from '../../../design/v2/components/Dialog/Dialog.tsx';
import { CATALOG_EN } from '../../../i18n/catalog.en.ts';
import { createFakeConnect, type FakeConnect, type FakeConnectOptions } from '../../../design/lab/pages/P6/fakes.ts';
import { P6_COPY_SPEC, P6_NEUTRAL_KEYS } from '../copy/keys.ts';
import { ConnectPage, type ConnectMode } from '../ConnectPage.tsx';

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

const P6_EN = Object.fromEntries(P6_NEUTRAL_KEYS.map((k) => [k, CATALOG_EN[k]]));
const PORT = createCopyPort({ spec: P6_COPY_SPEC, catalogs: { en: P6_EN } });

type Node = ReactTestRenderer.ReactTestInstance;
const settle = async (ms = 0) => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
};

async function mount(mode: ConnectMode, o: FakeConnectOptions = {}) {
  const fake: FakeConnect = createFakeConnect(o);
  const onResolve = jest.fn();
  const onBack = jest.fn();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <CopyProvider port={PORT}>
          <ConnectPage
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

  it('the three choices are geometrically identical, and none is preselected (QA-144)', async () => {
    const p = await mount('connect');
    const rows = ['moodOnly', 'hc', 'strap'].map((id) => p.byId(`p6.row.${id}`)[0]);
    const heights = rows.map((r) => [r.props.style].flat().find((x) => x && 'minHeight' in x)?.minHeight);
    expect(new Set(heights).size).toBe(1);
    for (const id of ['moodOnly', 'hc', 'strap']) expect(p.byId(`p6.${id}.row`)[0].props.accessibilityState).toBeUndefined();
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
    expect(p.texts()).toContain('Not yet available');
    await p.press('p6.strap.row');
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
