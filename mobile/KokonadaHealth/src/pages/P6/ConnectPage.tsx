// P6 · Connect services (B3 P6 charter, spec v2 round 2). One page, two modes (P6-A):
//   · `connect`, a boot root: Mood only, Health Connect and the strap, equal and none preselected (QA-144). It resolves
//     only on an explicit choice: Mood only (1 tap), or a lane that has reached connected, after the hold (RA-111).
//   · `integrations`, pushed: Health Connect, the strap, and Music (Spotify, YouTube status only); Garmin's block is off
//     in this build (CA-B3W2-04). Rows are not buttons; their text Buttons are.
// The order of asks (§4): a tap, then ConsentPort, acted on only on `proceed` and only once; then the OS ask. Every
// lane action is single-flight; every hold and late answer is dropped when the epoch moves (RA-94). R keys render held.
// A link triggers only a re-pull; a notice shows only for this account's own attempt (linkIntake.ts, RA-106).
//
// R2 (test build 3941e95): the three connect choices are one identical two-line ListRow each (REG-068, QA-144): name,
// description, one chevron; no status, no mark and no action button until a choice has an outcome. Integrations rows put the
// description under the name; each lane's action is its real state from the adapter, one button per action, with room
// between. The bottom clears the system gesture bar. The Toggle mirrors with the page: on = the thumb at the end, and the
// end is the left in RTL (Toggle.tsx). "Last signal {time}" is read live (relativeTime.ts).

import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ConsentIntent, ConsentPort, ConsentStatus } from '../../app/ports/consent.ts';
import type { HcAvailability, HcGrant, IntegrationsPort, IntegrationsStatus, LaneResult } from '../../app/ports/integrations.ts';
import type { Unsubscribe } from '../../app/ports/common.ts';
import type { ConnectionPort, LifecyclePort, ShellLinksPort } from '../P1/navigation/contract.ts';
import type { MotionPorts } from '../../design/v2/motion/ports.ts';
import { useMotionPolicy, type MotionTier } from '../../design/v2/motion/useMotionPolicy.ts';
import { useCopy } from '../../design/v2/copy/useCopy.ts';
import type { CopyArgs } from '../../design/v2/copy/CopyPort.ts';
import { useTokens } from '../../design/v2/tokens/useTokens.ts';
import { Announcer } from '../../design/v2/components/Announcer/Announcer.tsx';
import { Button } from '../../design/v2/components/Button/Button.tsx';
import { Dialog } from '../../design/v2/components/Dialog/Dialog.tsx';
import { Heading } from '../../design/v2/components/Heading/Heading.tsx';
import { Icon, type IconName } from '../../design/v2/components/Icon/Icon.tsx';
import { InlineNotice } from '../../design/v2/components/InlineNotice/InlineNotice.tsx';
import { Link } from '../../design/v2/components/Link/Link.tsx';
import { ListRow } from '../../design/v2/components/ListRow/ListRow.tsx';
import { ProgressText } from '../../design/v2/components/ProgressText/ProgressText.tsx';
import { useHeldText } from '../../design/v2/components/ReservedSlot/heldText.tsx';
import { ReservedSlot } from '../../design/v2/components/ReservedSlot/ReservedSlot.tsx';
import { ScreenFrame, type FrameInsets } from '../../design/v2/components/ScreenFrame/ScreenFrame.tsx';
import { StatusMark } from '../../design/v2/components/StatusMark/StatusMark.tsx';
import { Text, type TextScript } from '../../design/v2/components/Text/Text.tsx';
import { Toggle } from '../../design/v2/components/Toggle/Toggle.tsx';
import { TopBar } from '../../design/v2/components/TopBar/TopBar.tsx';
import { PRIVACY_POLICY_LABEL } from '../../legal/legalLinks.ts';
import { P6_HELD_LINES_2X, P6_REGULATED_SPEC, type P6NeutralKey, type P6RegulatedKey } from './copy/keys.ts';
import { P6_TEST_BUILD, createConnectedHold, createSingleFlight, holdMs, STATUS_READ_BOUND_MS } from './connectModel.ts';
import { isolateName } from './deviceName.ts';
import {
  hcRow, spotifyRow, strapOutcomeFromCode, strapRow, youtubeRow,
  type HcOutcome, type LaneAction, type LaneRow, type RowLine, type StrapOutcome,
} from './laneOutcomes.ts';
import { createLinkIntake, LINK_LANE_NAME, type LinkNotice } from './linkIntake.ts';
import { relativeAgo, RELATIVE_TICK_MS } from './relativeTime.ts';

export type ConnectMode = 'connect' | 'integrations';
export type ConnectChoice = 'moodOnly' | 'source';

/**
 * The floor of the bottom clearance, dp: the height of Android's gesture-navigation bar. The measured safe-area inset can
 * read 0 under edge-to-edge with gesture navigation, which left the Privacy link under the bar (E2E #89); the page never
 * clears less than this, and a larger measured inset (a three-button bar) is kept.
 */
export const GESTURE_BAR_CLEARANCE = 24;

const monotonicNow = (): number => {
  const p = (globalThis as { performance?: { now?: () => number } }).performance;
  return typeof p?.now === 'function' ? p.now() : Date.now();
};
const LRI = String.fromCharCode(0x2066);
const PDI = String.fromCharCode(0x2069);

/** What P6 needs beyond IntegrationsPort in this test build (integrationsAdapter's `extras`, structurally). */
export interface ConnectExtras {
  spotifyConnect(): Promise<LaneResult>;
  openHealthConnectStore(): void;
  openSettings(): void;
  epoch(): number;
  /** A pairing path is bound (false: no companion chooser in this build, C-P6-3). */
  readonly strapAvailable: boolean;
}

/** The kokonada://integrations deliveries (P1's, or the adapter's Linking listener in the test build). */
export interface ConnectLinkSource {
  subscribe(onUrl: (url: string) => void): Unsubscribe;
}

export interface ConnectPageProps {
  readonly mode: ConnectMode;
  readonly integrations: IntegrationsPort;
  readonly extras: ConnectExtras;
  readonly consent: ConsentPort;
  readonly connection: ConnectionPort;
  readonly links: Pick<ShellLinksPort, 'openLegalDoc'>;
  readonly motion: MotionPorts;
  readonly lifecycle?: LifecyclePort;
  readonly incoming?: ConnectLinkSource;
  /** Connect mode: the explicit choice that resolves the gate (P1's CONNECT_RESOLVED). */
  readonly onResolve: (choice: ConnectChoice) => void;
  /** Integrations mode: back pops. */
  readonly onBack: () => void;
  readonly script?: TextScript;
  readonly insets?: FrameInsets;
  readonly screenReader?: () => boolean;
  /** The monotonic clock the strap's last signal is on (default: performance.now). */
  readonly now?: () => number;
  /** The test-build switches (connectModel.P6_TEST_BUILD by default). */
  readonly testBuild?: { readonly spotifyConnect: boolean; readonly garminBlock: boolean };
}

type Notice = { readonly key: P6NeutralKey; readonly args?: CopyArgs };
type ChoiceLane = 'hc' | 'strap';
type DialogId = 'strapDisclosure' | 'disconnectStrap' | 'disconnectSpotify';

interface PageState {
  readonly status: IntegrationsStatus | null;
  readonly statusFailed: boolean;
  readonly availability: HcAvailability | null;
  readonly grant: HcGrant | null;
  readonly readSwitch: boolean;
  readonly consent: ConsentStatus | null;
  readonly hcOutcome: HcOutcome | null;
  readonly strapOutcome: StrapOutcome | null;
  readonly notice: Notice | null;
  readonly dialog: DialogId | null;
  readonly announce: string | null;
}

const INITIAL: PageState = {
  status: null, statusFailed: false, availability: null, grant: null, readSwitch: true, consent: null,
  hcOutcome: null, strapOutcome: null, notice: null, dialog: null, announce: null,
};

type Patch = Partial<PageState>;
const reduce = (s: PageState, p: Patch): PageState => ({ ...s, ...p });

const withBound = <T,>(work: Promise<T>): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('bound')), STATUS_READ_BOUND_MS);
    work.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });

const ACTION_KEY: Readonly<Record<LaneAction, P6NeutralKey>> = {
  start: 'connect.action.start',
  setUp: 'connect.action.setUp',
  pair: 'connect.action.pair',
  connect: 'connect.action.connect',
  disconnect: 'connect.action.disconnect',
  review: 'connect.action.review',
  turnOn: 'connect.action.turnOn',
  retry: 'connect.action.retry',
  chooseData: 'connect.action.chooseData',
  getHealthConnect: 'connect.action.getHealthConnect',
  updateHealthConnect: 'connect.action.updateHealthConnect',
  openHealthConnect: 'connect.action.openHealthConnect',
  openSettings: 'connect.action.openSettings',
};

export function ConnectPage(props: ConnectPageProps) {
  const {
    mode, integrations, extras, consent, connection, links, motion, lifecycle, incoming, onResolve, onBack,
    script = 'latin', insets, screenReader, now = monotonicNow, testBuild = P6_TEST_BUILD,
  } = props;
  const copy = useCopy();
  const heldWords = useHeldText();
  const frameInsets = useMemo(
    () => ({ top: insets?.top ?? 0, bottom: Math.max(insets?.bottom ?? 0, GESTURE_BAR_CLEARANCE), ...(insets?.keyboard ? { keyboard: insets.keyboard } : {}) }),
    [insets],
  );
  const tokens = useTokens();
  const tier = useMotionPolicy(motion);
  const [s, patch] = useReducer(reduce, INITIAL);
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const flight = useMemo(() => createSingleFlight(bump), []);
  const hold = useMemo(() => createConnectedHold(() => extras.epoch()), [extras]);
  const intake = useMemo(() => createLinkIntake(), []);
  const mounted = useRef(true);
  const chosen = useRef<'hc' | 'strap' | null>(null);
  const [epochSeen, setEpochSeen] = useState(() => extras.epoch());
  /** The connect choices a person has tried: only these show an outcome (QA-144). */
  const [tried, setTried] = useState<readonly ChoiceLane[]>([]);
  const [, tick] = useReducer((n: number) => n + 1, 0);

  const conn = useSyncExternalStore(connection.subscribe, connection.view);
  const reachable = conn.status !== 'down';
  const strapView = useSyncExternalStore(integrations.heartRateDevice.subscribe, integrations.heartRateDevice.view);

  const text = useCallback((key: P6NeutralKey, args?: CopyArgs) => copy.text(key as never, args), [copy]);

  /** Runs the patch only if the epoch it started in still holds (RA-94). */
  const guarded = useCallback((startedIn: number, p: Patch) => {
    if (mounted.current && extras.epoch() === startedIn) patch(p);
  }, [extras]);

  const refresh = useCallback(async () => {
    const e = extras.epoch();
    const hc = integrations.healthConnect;
    const [status, availability, consentStatus] = await Promise.all([
      withBound(integrations.status()).then((v) => v, () => null),
      hc.availability().catch((): HcAvailability => 'unsupported'),
      consent.status().catch(() => null),
    ]);
    const grant = availability === 'available' ? await hc.granted().catch((): HcGrant => 'none') : null;
    guarded(e, {
      status, statusFailed: status === null, availability, grant, readSwitch: hc.readSwitch(), consent: consentStatus,
    });
    return status;
  }, [consent, extras, guarded, integrations]);

  // Mount: the first read; on an account switch, drop attempts, holds and outcomes (RA-94).
  useEffect(() => {
    mounted.current = true;
    void refresh();
    return () => {
      mounted.current = false;
      hold.cancel();
    };
  }, [hold, refresh]);

  useEffect(() => {
    const now = extras.epoch();
    if (now !== epochSeen) {
      intake.reset();
      hold.cancel();
      chosen.current = null;
      setTried([]);
      patch({ ...INITIAL });
      setEpochSeen(now);
      void refresh();
    }
  });

  // Foreground: re-pull (a browser return with no value; a revocation in Health Connect's settings).
  useEffect(() => {
    if (!lifecycle) return undefined;
    let was = lifecycle.active();
    return lifecycle.subscribe(() => {
      const active = lifecycle.active();
      if (active && !was) void refresh();
      was = active;
    });
  }, [lifecycle, refresh]);

  // Links: a re-pull only; a notice only for this account's own attempt.
  useEffect(() => {
    if (!incoming) return undefined;
    return incoming.subscribe((url) => {
      const e = extras.epoch();
      const decision = intake.deliver(url, e);
      if (decision.notice) guarded(e, { notice: toNotice(decision.notice) });
      if (!decision.repull) return;
      void refresh().then((status) => {
        if (!decision.confirm || status === null) return;
        const linked = decision.confirm === 'spotify' ? status.spotifyConnected : status.garmin.linked;
        const n = intake.confirm(decision.confirm, linked, e);
        // The announcement names the lane that was confirmed, never a fixed provider (ROWS_OWED #36).
        if (n) guarded(e, { notice: toNotice(n), announce: text('connect.announce.connected', { name: LINK_LANE_NAME[decision.confirm] }) });
      });
    });
  }, [extras, guarded, incoming, intake, refresh, text]);

  const hc = hcRow({
    availability: s.availability, grant: s.grant, readSwitch: s.readSwitch, consent: s.consent,
    outcome: s.hcOutcome, revoked: false, busy: flight.busy('hc'),
  });
  const strap = strapRow({
    view: strapView, outcome: s.strapOutcome, consent: s.consent, busy: flight.busy('strap'), available: extras.strapAvailable,
  });
  const spotify = spotifyRow({
    status: s.status, loadFailed: s.statusFailed, reachable, connectEnabled: testBuild.spotifyConnect,
    busy: flight.busy('spotify') || flight.busy('disconnect'),
  });

  // "Last signal {time}" is read live: re-read twice a minute while a time is shown.
  const lastAt = strap.lastAt ?? null;
  useEffect(() => {
    if (mode !== 'integrations' || lastAt === null) return undefined;
    const id = setInterval(tick, RELATIVE_TICK_MS);
    return () => clearInterval(id);
  }, [lastAt, mode]);

  // Connect mode: a lane the person chose that reaches connected resolves after the hold.
  useEffect(() => {
    if (mode !== 'connect') return;
    const lane = chosen.current;
    if ((lane === 'hc' && hc.connected) || (lane === 'strap' && strap.connected)) {
      hold.start(holdMs(screenReader?.() ?? false), () => onResolve('source'));
    }
  }, [hc.connected, hold, mode, onResolve, screenReader, strap.connected]);

  // ---- the lanes ------------------------------------------------------------------------------------------------------

  const askConsent = useCallback(async (intent: ConsentIntent): Promise<boolean> => {
    const outcome = await consent.request({ intent, origin: 'person' });
    if (outcome !== 'proceed') {
      const e = extras.epoch();
      void consent.status().then((st) => guarded(e, { consent: st }), () => undefined);
      return false;
    }
    return true;
  }, [consent, extras, guarded]);

  const runHc = useCallback((intent: ConsentIntent) => {
    chosen.current = 'hc';
    void flight.run('hc', async () => {
      const e = extras.epoch();
      const lane = integrations.healthConnect;
      const availability = await lane.availability().catch((): HcAvailability => 'unsupported');
      if (availability !== 'available') { guarded(e, { availability }); return; }
      if (!(await askConsent(intent))) return;
      const grant = await lane.request().catch((): HcGrant => 'none');
      const consentStatus = await consent.status().catch(() => null);
      guarded(e, {
        availability, grant, consent: consentStatus, readSwitch: lane.readSwitch(),
        hcOutcome: grant === 'none' ? 'notGiven' : null,
        announce: grant === 'all' ? text('connect.announce.connected', { name: 'Health Connect' }) : null,
      });
    });
  }, [askConsent, consent, extras, flight, guarded, integrations, text]);

  const onHc = useCallback((action: LaneAction) => {
    switch (action) {
      case 'getHealthConnect':
      case 'updateHealthConnect':
        extras.openHealthConnectStore();
        return;
      case 'openHealthConnect':
        void integrations.healthConnect.openSettings();
        return;
      case 'review':
        runHc('renew');
        return;
      default:
        runHc('connectHealth');
    }
  }, [extras, integrations, runHc]);

  const onStrap = useCallback((action: LaneAction) => {
    if (action === 'openSettings') { extras.openSettings(); return; }
    if (action === 'disconnect') { patch({ dialog: 'disconnectStrap' }); return; }
    chosen.current = 'strap';
    void flight.run('strap', async () => {
      if (await askConsent(action === 'turnOn' ? 'renew' : 'pairStrap')) patch({ dialog: 'strapDisclosure' });
    });
  }, [askConsent, extras, flight]);

  const choose = useCallback(() => {
    patch({ dialog: null });
    void flight.run('strap', async () => {
      const e = extras.epoch();
      const res = await integrations.heartRateDevice.choose();
      if (res.kind === 'failed') guarded(e, { strapOutcome: strapOutcomeFromCode(res.code) });
      else guarded(e, { strapOutcome: null });
    });
  }, [extras, flight, guarded, integrations]);

  const forgetStrap = useCallback(() => {
    patch({ dialog: null });
    void flight.run('disconnect', async () => {
      await integrations.heartRateDevice.forget();
    });
  }, [flight, integrations]);

  const onSpotify = useCallback((action: LaneAction) => {
    if (action === 'disconnect') { patch({ dialog: 'disconnectSpotify' }); return; }
    void flight.run('spotify', async () => {
      const e = extras.epoch();
      const res = await extras.spotifyConnect();
      if (res.ok) intake.attempt('spotify', e);
      else guarded(e, { notice: { key: 'shell.link.notConnected' } });
    });
  }, [extras, flight, guarded, intake]);

  const disconnectSpotify = useCallback(() => {
    patch({ dialog: null });
    void flight.run('disconnect', async () => {
      const e = extras.epoch();
      const res = await integrations.disconnectSpotify();
      if (!res.ok) guarded(e, { notice: { key: 'connect.spotify.disconnectFailed' } });
      await refresh();
    });
  }, [extras, flight, guarded, integrations, refresh]);

  const setRead = useCallback((on: boolean) => {
    void integrations.healthConnect.setReadSwitch(on).then((r) => {
      if (r.ok) patch({ readSwitch: integrations.healthConnect.readSwitch() });
    });
  }, [integrations]);

  // ---- drawing --------------------------------------------------------------------------------------------------------

  const gap = (n: keyof typeof tokens.base.spacing) => <View style={{ height: tokens.base.spacing[n] }} />;

  const held = (key: P6RegulatedKey, role: 'body' | 'legal' | 'title' = 'legal') => (
    <ReservedSlot
      kind="heldCopy"
      id={key}
      role={role}
      script={script}
      lines={P6_REGULATED_SPEC[key].budget.lines}
      lines2x={P6_HELD_LINES_2X[key]}
      testID={`p6.held.${key}`}
    />
  );

  const line = (l: RowLine | null | undefined, testID: string) => {
    if (!l) return null;
    if (l.kind === 'held') return held(l.key);
    if (l.kind === 'progress') return <ProgressText label={text(l.key)} script={script} tier={tier} testID={testID} />;
    return <Text role="body" script={script} tone="secondary" testID={testID}>{text(l.key)}</Text>;
  };

  const statusLine = (row: LaneRow, id: string) => {
    if (!row.status) return null;
    if (row.status.kind !== 'text') return line(row.status, `p6.${id}.status`);
    return (
      <View style={styles.status}>
        {row.mark ? <StatusMark kind={row.mark} size="s" tone="secondary" line={{ role: 'body', script }} /> : null}
        <View style={[styles.grow, { marginStart: tokens.base.spacing['3'] }]}>
          {line(row.status, `p6.${id}.status`)}
        </View>
      </View>
    );
  };

  const actions = (row: LaneRow, id: string, on: (a: LaneAction) => void, busy: boolean, skip: readonly LaneAction[] = []) => (
    <View style={styles.actions}>
      {row.actions.filter((a) => !skip.includes(a)).map((a) => (
        // One button per action, each in its own slot with room after it: two actions never run together.
        <View key={a} testID={`p6.${id}.actionSlot.${a}`} style={{ marginEnd: tokens.base.spacing['5'] }}>
          <Button
            label={text(ACTION_KEY[a])}
            variant="text"
            script={script}
            tier={tier}
            busy={busy}
            onPress={() => on(a)}
            testID={`p6.${id}.action.${a}`}
          />
        </View>
      ))}
    </View>
  );

  const leading = (name: IconName) => <Icon name={name} size="m" tone="secondary" />;

  /** "Last signal {time}", read now; null when there is no reading, or the time's words are not in this copy. */
  const lastSignal = (row: LaneRow) => {
    if (row.lastAt === null || row.lastAt === undefined) return null;
    const ago = relativeAgo(now() - row.lastAt);
    let words: string;
    try {
      words = text(ago.key as never, { minutes: ago.minutes });
    } catch {
      return null;
    }
    return (
      <Text role="body" script={script} tone="secondary" testID="p6.strap.lastSignal">
        {text('connect.status.lastSignal', { time: `${LRI}${words}${PDI}` })}
      </Text>
    );
  };

  /** A row's description: under its name as the ListRow's second line; held (no words yet), the slot holds it under the row. */
  const describedBy = (desc: P6RegulatedKey | undefined) => {
    const words = desc === undefined ? null : heldWords(desc);
    const supporting = words !== null && words.trim() !== '' ? words : undefined;
    return { supporting, slot: desc !== undefined && supporting === undefined ? held(desc) : null };
  };

  const privacy = (
    <Link label={PRIVACY_POLICY_LABEL} script={script} onPress={() => links.openLegalDoc('privacy')} testID="p6.privacy" />
  );

  const notice = s.notice ? (
    <InlineNotice
      body={text(s.notice.key, s.notice.args)}
      script={script}
      actions={[{ kind: 'button', label: text('shell.notice.dismiss'), onPress: () => patch({ notice: null }) }] as const}
      testID="p6.notice"
    />
  ) : null;

  const dialogs = (
    <>
      <Dialog
        visible={s.dialog === 'strapDisclosure'}
        title={text('connect.name.strap')}
        body={[]}
        confirm={{ label: text('common.continue'), onPress: choose }}
        dismiss={{ label: text('common.notNow'), onPress: () => patch({ dialog: null }) }}
        script={script}
        tier={tier}
        testID="p6.dialog.strapDisclosure"
      />
      <Dialog
        visible={s.dialog === 'disconnectStrap'}
        title={text('connect.action.disconnect')}
        body={[]}
        destructive
        confirm={{ label: text('connect.action.disconnect'), onPress: forgetStrap }}
        dismiss={{ label: text('common.cancel'), onPress: () => patch({ dialog: null }) }}
        script={script}
        tier={tier}
        testID="p6.dialog.disconnectStrap"
      />
      <Dialog
        visible={s.dialog === 'disconnectSpotify'}
        title={text('connect.action.disconnect')}
        body={[]}
        destructive
        confirm={{ label: text('connect.action.disconnect'), onPress: disconnectSpotify }}
        dismiss={{ label: text('common.cancel'), onPress: () => patch({ dialog: null }) }}
        script={script}
        tier={tier}
        testID="p6.dialog.disconnectSpotify"
      />
    </>
  );

  if (mode === 'connect') {
    const resolveAfterHold = () => hold.start(holdMs(screenReader?.() ?? false), () => onResolve('source'));
    // One identical row per choice (REG-068, QA-144): the same ListRow, name, description and chevron. Nothing else sits in
    // it: a status, its mark and an action show only under a choice a person has tried, or that has a real state to say.
    const chooseRow = (id: string, name: string, icon: IconName, desc: P6RegulatedKey, row: LaneRow | null, lane: ChoiceLane | null, on: () => void) => {
      const { supporting, slot } = describedBy(desc);
      const showOutcome = row !== null && row.status !== null && ((lane !== null && tried.includes(lane)) || row.mark === 'notice' || row.mark === 'done');
      return (
        <View testID={`p6.row.${id}`}>
          <ListRow
            label={name}
            script={script}
            leading={leading(icon)}
            {...(supporting !== undefined ? { supporting } : {})}
            trailing={<Icon name="chevron" size="s" tone="secondary" />}
            onPress={on}
            accessibilityRole="button"
            testID={`p6.${id}.row`}
          />
          {slot}
          {showOutcome ? (
            <View style={{ marginStart: tokens.base.spacing['9'] + tokens.base.spacing['5'] }}>{statusLine(row, id)}</View>
          ) : null}
        </View>
      );
    };
    // A connected lane resolves after the hold; otherwise its first way forward; with none (unavailable), nothing.
    const laneTap = (lane: ChoiceLane, row: LaneRow, run: (a: LaneAction) => void) => () => {
      setTried((t) => (t.includes(lane) ? t : [...t, lane]));
      if (row.connected) resolveAfterHold();
      else if (row.actions[0]) run(row.actions[0]);
    };
    return (
      <ScreenFrame insets={frameInsets} scroll testID="p6.connect">
        <View style={{ height: tokens.base.topBar.height }} />
        {gap('8')}
        <Heading level="display" script={script} testID="p6.title">{text('connect.title')}</Heading>
        {gap('5')}
        {held('connect.lead', 'body')}
        {gap('8')}
        {chooseRow('moodOnly', text('connect.moodOnly.name'), 'session', 'connect.moodOnly.desc', null, null, () => onResolve('moodOnly'))}
        {gap('7')}
        <Text role="label" script={script} tone="secondary">{text('connect.section.withHeartRate')}</Text>
        {gap('3')}
        {chooseRow('hc', 'Health Connect', 'body', 'connect.hc.desc', hc, 'hc', laneTap('hc', hc, onHc))}
        {chooseRow('strap', text('connect.name.strap'), 'strap', 'connect.strap.desc', strap, 'strap', laneTap('strap', strap, onStrap))}
        {gap('8')}
        {privacy}
        {gap('5')}
        {dialogs}
        <Announcer message={s.announce} />
      </ScreenFrame>
    );
  }

  const block = (id: string, name: string, icon: IconName | null, row: LaneRow, on: (a: LaneAction) => void, busy: boolean, extra?: React.ReactNode, desc?: P6RegulatedKey) => {
    const { supporting, slot } = describedBy(desc);
    return (
      <View testID={`p6.block.${id}`}>
        <ListRow label={name} script={script} leading={icon ? leading(icon) : undefined} {...(supporting !== undefined ? { supporting } : {})} testID={`p6.${id}.row`} />
        {slot}
        {statusLine(row, id)}
        {row.label ? <Text role="body" script={script} tone="secondary" testID={`p6.${id}.device`}>{isolateName(row.label)}</Text> : null}
        {id === 'strap' ? lastSignal(row) : null}
        {line(row.note, `p6.${id}.note`)}
        {extra}
        {actions(row, id, on, busy)}
      </View>
    );
  };

  const hcExtra = (
    <>
      {hc.readToggle ? (
        <>
          <Toggle value={s.readSwitch} onChange={setRead} label={text('connect.hc.read.label')} script={script} tier={tier} testID="p6.hc.read" />
          {held('connect.hc.read.desc')}
        </>
      ) : null}
      {hc.manageAccess ? (
        <Link label={text('connect.manageAccess')} script={script} onPress={() => void integrations.healthConnect.openSettings()} testID="p6.hc.manage" />
      ) : null}
    </>
  );

  return (
    <ScreenFrame insets={frameInsets} scroll testID="p6.integrations">
      <TopBar variant="pushed" back={{ label: text('shell.back'), onPress: onBack }} title={text('connect.integrations.title')} script={script} />
      {notice ? <>{gap('5')}{notice}</> : null}
      {s.statusFailed && reachable ? (
        <>
          {gap('5')}
          <InlineNotice
            body={text('connect.status.error')}
            script={script}
            actions={[{ kind: 'button', label: text('connect.action.retry'), onPress: () => void refresh() }] as const}
            testID="p6.loadError"
          />
        </>
      ) : null}
      {gap('7')}
      <Text role="label" script={script} tone="secondary">{text('connect.section.heartRate')}</Text>
      {block('hc', 'Health Connect', 'body', hc, onHc, flight.busy('hc'), hcExtra, 'connect.hc.desc')}
      {gap('5')}
      {block('strap', text('connect.name.strap'), 'strap', strap, onStrap, flight.busy('strap') || flight.busy('disconnect'), undefined, 'connect.strap.desc')}
      {gap('7')}
      <Text role="label" script={script} tone="secondary">{text('connect.section.music')}</Text>
      {block('spotify', 'Spotify', null, spotify, onSpotify, flight.busy('spotify') || flight.busy('disconnect'))}
      {block('youtube', 'YouTube', null, youtubeRow(), () => undefined, false)}
      {gap('8')}
      {privacy}
      {gap('7')}
      {dialogs}
      <Announcer message={s.announce} />
    </ScreenFrame>
  );
}

function toNotice(n: LinkNotice): Notice {
  return 'args' in n ? { key: n.key, args: n.args } : { key: n.key };
}

const styles = StyleSheet.create({
  status: { flexDirection: 'row', alignItems: 'flex-start' },
  grow: { flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap' },
});

export type { MotionTier };
