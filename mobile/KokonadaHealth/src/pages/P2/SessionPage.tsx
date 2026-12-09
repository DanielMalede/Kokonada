// P2 · Session: place and Genesis (B2 P2 spec; charter §1, §3-§5). The app's core: up to three points on the plate,
// one press, music. The page reads its ports only (SessionPort, HealthStatePort, PlaybackPort, the motion and
// lifecycle ports) and P1's leaf seams (useScreenFocus, useChromeRects); the real music path behind SessionPort is
// v1's generation socket, unchanged.
//
// Frame (spec §2, useSessionLayout): the field full-bleed beneath transparent chrome; the AI line pinned at the top
// (held: legal.aiDisclosure.short); the voice box over the plate; the Well pinned directly above the strip band P2
// always reserves; P1's notice slot, strip and nav are the shell's. The plate group is laid out left to right in every
// locale (QA-088), child order [PlateEntry, RimLabels, BeadLayer, PlateTouch] (designer ruling 9).
//
// The field: stress 0, confidence null (P2-B); genesis while pending; quiet presence from quietZones; and
// `active = focused ∧ appActive`, passed explicitly (RA-59). CommitCTA is bound with onStart={cta.start} (DEC-195).

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { PixelRatio, ScrollView, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { screenToCircumplex } from '../../experience/wheel/wheelGeometry';
import type { LifecyclePort } from '../P1/navigation/contract.ts';
import { useChromeRects } from '../P1/navigation/useChromeRects.ts';
import { useScreenFocus } from '../P1/navigation/useScreenFocus.ts';
import type { HealthStatePort } from '../../app/ports/healthState.ts';
import type { PlaybackPort } from '../../app/ports/playback.ts';
import type { GenerationView, SessionPort } from '../../app/ports/session.ts';
import { useRealtimeFieldClock } from '../../design/v2/clock/fieldClock.ts';
import { AiDisclosure } from '../../design/v2/components/AiDisclosure/AiDisclosure.tsx';
import { BeadLayer } from '../../design/v2/components/Bead/BeadLayer.tsx';
import { useBeadPresence } from '../../design/v2/components/Bead/useBeadPresence.ts';
import { Button } from '../../design/v2/components/Button/Button.tsx';
import { CommitCTA, useCtaMachine } from '../../design/v2/components/CommitCTA/CommitCTA.tsx';
import { EmotionListSheet, type EmotionListItem } from '../../design/v2/components/EmotionListSheet/EmotionListSheet.tsx';
import { LinkBack } from '../../design/v2/components/LinkBack/LinkBack.tsx';
import { InlineNotice, type NoticeActions } from '../../design/v2/components/InlineNotice/InlineNotice.tsx';
import { plateGeometry } from '../../design/v2/components/Plate/geometry.ts';
import { Plate } from '../../design/v2/components/Plate/Plate.tsx';
import { PlateEntry, type PlateEntryHandle } from '../../design/v2/components/PlateTouch/PlateEntry.tsx';
import { PlateTouch } from '../../design/v2/components/PlateTouch/PlateTouch.tsx';
import { ReservedSlot } from '../../design/v2/components/ReservedSlot/ReservedSlot.tsx';
import { RimLabels, type RimWords } from '../../design/v2/components/RimLabels/RimLabels.tsx';
import { StatusMark } from '../../design/v2/components/StatusMark/StatusMark.tsx';
import { Text, type TextScript } from '../../design/v2/components/Text/Text.tsx';
import { VoiceText } from '../../design/v2/components/VoiceText/VoiceText.tsx';
import { Well } from '../../design/v2/components/Well/Well.tsx';
import { useCopy } from '../../design/v2/copy/useCopy.ts';
import type { FieldLayout } from '../../design/v2/field/fieldDriver.ts';
import { FieldView } from '../../design/v2/field/FieldView.tsx';
import { staticsFor } from '../../design/v2/field/statics.ts';
import type { MotionPorts } from '../../design/v2/motion/ports.ts';
import { useMotionPolicy } from '../../design/v2/motion/useMotionPolicy.ts';
import { DirectionContext, DirectionProvider } from '../../design/v2/tokens/DirectionProvider.tsx';
import { EXTENSIONS } from '../../design/v2/tokens/tokens.extensions.generated.ts';
import { BASE } from '../../design/v2/tokens/tokens.generated.ts';
import { useTokens } from '../../design/v2/tokens/useTokens.ts';
import { LOCKED_GET_SPOTIFY_FREE, type P2CopySpec, type P2Key } from './copy/keys.ts';
import { useSessionLayout } from './layout/useSessionLayout.ts';
import { sessionView } from './model/sessionMachine.ts';
import { quietZones } from './model/quietZones.ts';
import { exceedsSlop } from './model/touchSlop.ts';
import { VOICE_LINE_KEYS, type VoiceLineKey } from './model/voiceLine.ts';
import { OptionsSheet } from './OptionsSheet.tsx';

/** What the composition root hands P2 (through SessionPortsProvider, or as a prop). */
export interface SessionPagePorts {
  readonly session: SessionPort;
  readonly healthState: HealthStatePort;
  readonly playback: PlaybackPort;
  readonly motion: MotionPorts;
  readonly lifecycle: LifecyclePort;
  /** Whether the phone has a connection now (the failure line's offline or generic). Absent: online. */
  readonly online?: () => boolean;
  /** Navigates to P6.integrations (noProvider's action). Absent: the action is inert (a dead end until P6). */
  readonly openIntegrations?: () => void;
}

/** The composition root provides P2's ports here; the route's component reads them. */
export const SessionPortsContext = createContext<SessionPagePorts | null>(null);
export const SessionPortsProvider = SessionPortsContext.Provider;

/** The route's component (PageRoute.component takes no props): it reads the ports the root provided. */
export function SessionRoute() {
  const ports = useContext(SessionPortsContext);
  if (ports === null) throw new Error('P2.session needs SessionPortsProvider above it (the composition root binds the session ports)');
  return <SessionPage ports={ports} />;
}

const DIRECTION = 'abyss' as const;
const STATICS = staticsFor(DIRECTION, EXTENSIONS as never);
const PROGRESS_DELAY_MS = BASE.feedback.progressDelay;
const RIM_KEYS = { top: 'plate.rim.top', right: 'plate.rim.right', bottom: 'plate.rim.bottom', left: 'plate.rim.left' } as const;
const RIM_A11Y_KEYS = { top: 'plate.rim.a11y.top', right: 'plate.rim.a11y.right', bottom: 'plate.rim.a11y.bottom', left: 'plate.rim.a11y.left' } as const;
/** The list's places (EmotionListSheet), one per voice-line key, at the point that key names. */
const LIST_POINTS: Readonly<Record<VoiceLineKey, { x: number; y: number }>> = {
  'placement.energyPleasant': { x: 0.6, y: 0.6 },
  'placement.energyUnpleasant': { x: -0.6, y: 0.6 },
  'placement.calmPleasant': { x: 0.6, y: -0.6 },
  'placement.calmUnpleasant': { x: -0.6, y: -0.6 },
  'placement.neutral': { x: 0, y: 0 },
};

/** The copy port, read safely: text() for N keys, held() for R keys (null while held or missing). */
function useP2Copy() {
  const port = useCopy<P2CopySpec>();
  return useMemo(() => ({
    script: (String(port.locale).startsWith('he') ? 'hebrew' : 'latin') as TextScript,
    text(key: P2Key): string {
      try {
        const r = port.resolve(key);
        return r.kind === 'text' ? r.text : '…';
      } catch {
        return '…';
      }
    },
    /** A key P2's spec does not declare (the test build's draft port or a later catalog answers it, as P10 reads
     *  bead.latest.label): its text, or null while it is missing or held. */
    heldAny(key: string): string | null {
      try {
        const r = (port as unknown as { resolve(k: string): { kind: string; text?: string } }).resolve(key);
        return r.kind === 'text' && typeof r.text === 'string' && r.text.trim() !== '' ? r.text : null;
      } catch {
        return null;
      }
    },
    held(key: P2Key): string | null {
      try {
        const r = port.resolve(key);
        return r.kind === 'text' && r.text.trim() !== '' ? r.text : null;
      } catch {
        return null;
      }
    },
  }), [port]);
}

function useRead<T>(subscribe: (l: () => void) => () => void, read: () => T): T {
  return useSyncExternalStore(subscribe, read);
}

export function SessionPage({ ports }: { readonly ports: SessionPagePorts }) {
  const direction = useContext(DirectionContext);
  if (direction === null) {
    return (
      <DirectionProvider direction={DIRECTION}>
        <SessionBody ports={ports} />
      </DirectionProvider>
    );
  }
  return <SessionBody ports={ports} />;
}

function SessionBody({ ports }: { readonly ports: SessionPagePorts }) {
  const { session, healthState, playback, lifecycle } = ports;
  const tokens = useTokens();
  const copy = useP2Copy();
  const script = copy.script;
  const tier = useMotionPolicy(ports.motion);
  const focused = useScreenFocus();
  const chrome = useChromeRects();
  const layout = useSessionLayout(script);

  const subSession = useCallback((l: () => void) => session.subscribe(l), [session]);
  const taps = useRead(subSession, () => session.taps());
  const generation = useRead(subSession, () => session.generation());
  const live = useRead(subSession, () => session.live());
  const note = useRead(subSession, () => session.note());
  const activity = useRead(subSession, () => session.activity());
  const health = useRead(useCallback((l: () => void) => healthState.subscribe(l), [healthState]), () => healthState.view());
  const availability = useRead(useCallback((l: () => void) => playback.subscribe(l), [playback]), () => playback.availability());
  const appActive = useRead(useCallback((l: () => void) => lifecycle.subscribe(l), [lifecycle]), () => lifecycle.active());
  const online = ports.online ? ports.online() : true;

  // feedback.progressDelay: the Genesis line crossfades in only after it.
  const pending = generation.phase === 'pending';
  const [progressShown, setProgressShown] = useState(false);
  useEffect(() => {
    setProgressShown(false);
    if (!pending) return undefined;
    const timer = setTimeout(() => setProgressShown(true), PROGRESS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [pending]);

  // The failure line yields on the next taps change, commit or blur.
  const [dismissed, setDismissed] = useState<GenerationView | null>(null);
  const lastTaps = useRef(taps);
  useEffect(() => {
    if (lastTaps.current !== taps) {
      lastTaps.current = taps;
      if (generation.phase === 'failed') setDismissed(generation);
    }
  }, [taps, generation]);
  useEffect(() => {
    if (!focused && generation.phase === 'failed') setDismissed(generation);
  }, [focused, generation]);

  const view = sessionView({
    taps, generation, availability, live, health, online, progressShown,
    failureDismissed: generation.phase === 'failed' && dismissed === generation,
  });

  // The field.
  const active = focused && appActive;
  const clock = useRealtimeFieldClock(BASE.field.clock.T, active && tier !== 'still');
  const paint = useMemo(() => ({ id: tokens.id, face: tokens.face }), [tokens.id, tokens.face]);
  const cta = useCtaMachine(paint, tier, taps);
  const presence = useBeadPresence(taps, tier);
  // The header's quiet rect is its laid-out height (it grows past the 1.0 reserve at large type, up to its ceiling),
  // never the 1.0 reserve (B2 designer: the AI line sat on live field glow at 2.0).
  const [aiHeight, setAiHeight] = useState<number | null>(null);
  const onAiLayout = useCallback((e: LayoutChangeEvent) => setAiHeight(e.nativeEvent.layout.height), []);
  const aiRect = useMemo(
    () => (aiHeight === null ? layout.aiLine : { ...layout.aiLine, height: Math.min(layout.aiMaxHeight, Math.max(layout.aiLine.height, aiHeight)) }),
    [layout.aiLine, layout.aiMaxHeight, aiHeight],
  );
  const quiet = quietZones({
    chrome,
    origin: { x: 0, y: 0 },
    aiLine: aiRect,
    voiceBox: view.voiceBox.kind === 'none' ? null : layout.voiceBox,
    well: view.well === 'none' ? null : layout.well,
    stripBand: layout.stripBand,
  });
  const fieldLayout: FieldLayout = useMemo(() => ({
    width: layout.width,
    height: layout.height,
    centre: layout.centre,
    radius: layout.diameter / 2,
    fontScale: layout.fontScale,
    quietRects: quiet.rects,
  }), [layout, quiet.rects]);

  const diameter = layout.diameter;
  const plate = useMemo(() => plateGeometry(tokens, diameter, layout.fontScale), [tokens, diameter]);
  const entry = useRef<PlateEntryHandle>(null);
  const [listOpen, setListOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);

  const rimWords: RimWords = { top: copy.held(RIM_KEYS.top) ?? '', right: copy.held(RIM_KEYS.right) ?? '', bottom: copy.held(RIM_KEYS.bottom) ?? '', left: copy.held(RIM_KEYS.left) ?? '' };
  const rimA11y: RimWords = { top: copy.held(RIM_A11Y_KEYS.top) ?? '', right: copy.held(RIM_A11Y_KEYS.right) ?? '', bottom: copy.held(RIM_A11Y_KEYS.bottom) ?? '', left: copy.held(RIM_A11Y_KEYS.left) ?? '' };
  const listItems: EmotionListItem[] = VOICE_LINE_KEYS.flatMap((key) => {
    const label = copy.held(key);
    return label === null ? [] : [{ key, label, point: LIST_POINTS[key] }];
  });

  // A touch is a tap only while it stays inside the platform slop: PlateTouch places a drag at its release, so a swipe over the
  // plate that scrolls nothing placed a point (E2E #87 on P10). The plate's box watches the touches without ever taking one.
  const touch = useRef<{ from: { x: number; y: number }; dragged: boolean } | null>(null);
  const onTouchStart = useCallback((e: GestureResponderEvent) => {
    touch.current = { from: { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }, dragged: false };
    return false;
  }, []);
  const onTouchMove = useCallback((e: GestureResponderEvent) => {
    const t = touch.current;
    if (t !== null && !t.dragged && exceedsSlop(t.from, { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })) t.dragged = true;
    return false;
  }, []);
  const onPlace = useCallback((point: { x: number; y: number }) => {
    if (touch.current?.dragged === true) return;
    session.place(point);
  }, [session]);

  const onCommit = useCallback(() => { session.commit().catch(() => undefined); }, [session]);
  const onHeart = useCallback(() => { session.startHeart().catch(() => undefined); }, [session]);
  const box = { left: layout.centre[0] - diameter / 2, top: layout.centre[1] - diameter / 2, width: diameter, height: diameter };
  const actionShown = cta.machine.opacity !== null && cta.machine.opacity.kind === 'show';
  const options = (
    <Button label={copy.text('session.options.open')} variant="text" script={script} onPress={() => setOptionsOpen(true)} tier={tier} testID="hero.options" />
  );

  return (
    <View testID="p2.session" style={styles.root}>
      <FieldView
        direction={DIRECTION}
        face={tokens.face}
        scene="P2.session"
        statics={STATICS}
        taps={taps}
        layout={fieldLayout}
        pxPerDp={PixelRatio.get()}
        tier={tier}
        stress={0}
        confidence={null}
        genesis={view.genesis}
        clock={clock}
        quietPresence={quiet.presence}
        onStart={cta.start}
        active={active}
      />

      <View style={[styles.abs, rect(layout.aiLine)]} testID="hero.aiLine.box" onLayout={onAiLayout}>
        {/* Past its ceiling the line scrolls inside its box, so it never reaches the plate (never capped in words). */}
        <ScrollView testID="hero.aiLine.scroll" style={{ maxHeight: layout.aiMaxHeight }} showsVerticalScrollIndicator={false}>
          <AiDisclosure copy={(key) => copy.held(key)} script={script} testID="hero.aiLine" />
        </ScrollView>
      </View>

      <View style={[styles.abs, rect(layout.voiceBox), styles.voiceBox]} testID="hero.voiceLine" pointerEvents="none">
        <VoiceBox view={view.voiceBox} script={script} held={copy.held} text={copy.text} />
      </View>

      <View testID="p2.plateBox" style={styles.ltrFill} pointerEvents="box-none">
        <View style={[styles.plate, box]} collapsable={false} onStartShouldSetResponderCapture={onTouchStart} onMoveShouldSetResponderCapture={onTouchMove}>
          <Plate diameter={diameter} fontScale={layout.fontScale}>
            <PlateEntry ref={entry} plate={plate} label={copy.held('plate.a11y.label') ?? ''} hint={copy.held('plate.a11y.hint') ?? ''} onOpenList={() => setListOpen(true)} onFocusChange={() => undefined} inert={false} />
            <RimLabels diameter={diameter} fontScale={layout.fontScale} words={rimWords} a11y={rimA11y} script={script} beads={presence.beads} looks={presence.looks} />
            <BeadLayer beads={presence.beads} plate={plate} looks={presence.looks} />
            <PlateTouch
              plate={plate}
              taps={taps}
              toPoint={screenToCircumplex}
              onPlace={onPlace}
              onRemoveLatest={() => session.removeLatest()}
              haptics={session.haptics}
              inert={false}
              entry={entry}
              latestLabel={copy.heldAny('bead.latest.label') ?? ''}
              removeLabel={copy.text('list.removeLatest')}
            />
          </Plate>
        </View>
      </View>

      <View style={[styles.abs, rect(layout.well)]} testID="hero.well" pointerEvents="box-none">
        {view.well === 'commit' ? (
          <Well actionShown={actionShown} script={script} tier={tier} host="commit">
            <View style={styles.row}>
              <View style={styles.flex}>
                <CommitCTA machine={cta.machine} label={copy.text('session.commit')} script={script} onCommit={onCommit} tier={tier} busy={view.busy} />
              </View>
              <View style={{ width: tokens.base.spacing['3'] }} />
              {options}
            </View>
          </Well>
        ) : null}
        {view.well === 'heart' ? (
          <View testID="hero.heart.row" style={styles.column}>
            <View testID="hero.heart.explain">
              <HeldLine id="session.heart.explain" text={copy.held('session.heart.explain')} role="caption" script={script} lines={2} lines2x={4} />
            </View>
            <View style={{ height: tokens.base.spacing['3'] }} />
            <View style={styles.row}>
              <View style={styles.flex}>
                {copy.held('session.heart.action') === null ? (
                  <ReservedSlot kind="heldCopy" id="session.heart.action" role="cta" script={script} lines={1} lines2x={2} testID="hero.heart" />
                ) : (
                  <Button label={copy.held('session.heart.action')!} variant="secondary" script={script} onPress={onHeart} tier={tier} height="cta" testID="hero.heart" />
                )}
              </View>
              <View style={{ width: tokens.base.spacing['3'] }} />
              {options}
            </View>
          </View>
        ) : null}
        {view.well === 'liveSentence' ? (
          <View style={styles.row} testID="hero.live">
            <View style={styles.flex} testID="hero.live.sentence">
              <HeldLine id="session.live.sentence" text={copy.held('session.live.sentence')} role="body" script={script} lines={1} lines2x={2} />
            </View>
            <Button label={copy.text('session.live.off')} variant="text" script={script} onPress={() => session.setLive(false)} tier={tier} testID="hero.live.off" />
          </View>
        ) : null}
        {view.well === 'providerNotice' ? (
          <View testID="hero.notice.provider.box">
            <InlineNotice body={providerBody(availability, copy.text)} script={script} actions={providerActions(availability, copy.text, playback, ports.openIntegrations)} testID="hero.notice.provider" />
            {availability === 'notInstalled' ? (
              // The store link is the provider's locked label, drawn as the link-back it is (underline, link-out glyph, 48 dp),
              // not a bare uppercase button (B2 designer: the notice read dead).
              <View style={{ paddingHorizontal: tokens.direction.notice.padding.horizontal }}>
                <LinkBack label={LOCKED_GET_SPOTIFY_FREE} script={script} onPress={() => playback.openStoreListing()} testID="hero.notice.provider.linkBack" />
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      <EmotionListSheet
        visible={listOpen}
        title={copy.text('list.title')}
        closeLabel={copy.text('list.close')}
        items={listItems}
        onPlace={(p) => { session.place(p); }}
        onClose={() => { setListOpen(false); entry.current?.focus(); }}
        script={script}
        tier={tier}
        bottomInset={layout.height - layout.stripBand.y}
        testID="p2.list"
      />
      <OptionsSheet
        visible={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        script={script}
        tier={tier}
        text={copy.text}
        held={copy.held}
        activity={activity}
        onActivity={(id) => session.setActivity(id)}
        noteRow={view.noteRow}
        note={note}
        onNote={(t) => { session.setNote(t); }}
        liveRow={view.liveRow}
        live={live}
        onLive={(on) => session.setLive(on)}
        topInset={layout.aiLine.y}
        bottomInset={layout.height - layout.stripBand.y}
      />
    </View>
  );
}

function VoiceBox({ view, script, held, text }: {
  readonly view: ReturnType<typeof sessionView>['voiceBox'];
  readonly script: TextScript;
  readonly held: (key: P2Key) => string | null;
  readonly text: (key: P2Key) => string;
}) {
  const tokens = useTokens();
  if (view.kind === 'none') return null;
  if (view.kind === 'failure') {
    return (
      <View style={styles.failure} testID="hero.failure">
        <StatusMark kind="notice" size="xs" tone="primary" line={{ role: 'body', script }} />
        <View style={[styles.failureText, { marginStart: tokens.base.spacing['3'] }]}>
          <Text role="body" script={script}>{text(view.key)}</Text>
        </View>
      </View>
    );
  }
  // Genesis lines: finding and building are N; assembling is R (held). Voice lines are R (placement.*, held).
  const words = view.kind === 'genesis' && view.key !== 'session.genesis.assembling' ? text(view.key) : held(view.key);
  if (words === null) return null;
  return <VoiceText script={script} testID={view.kind === 'genesis' ? 'hero.genesisLine' : 'hero.voiceLine.text'}>{words}</VoiceText>;
}

function HeldLine({ id, text, role, script, lines, lines2x }: {
  readonly id: P2Key;
  readonly text: string | null;
  readonly role: 'body' | 'caption';
  readonly script: TextScript;
  readonly lines: number;
  readonly lines2x: number;
}) {
  if (text === null) return <ReservedSlot kind="heldCopy" id={id} role={role} script={script} lines={lines} lines2x={lines2x} />;
  return <Text role={role} script={script} tone={role === 'caption' ? 'secondary' : 'primary'}>{text}</Text>;
}

function providerBody(availability: string, text: (key: P2Key) => string): string {
  if (availability === 'notInstalled') return text('provider.notInstalled.body');
  if (availability === 'needsSignIn') return text('provider.needsSignIn.body');
  if (availability === 'noProvider') return text('provider.none.body');
  return text('provider.cannotPlayHere.body');
}

function providerActions(
  availability: string,
  text: (key: P2Key) => string,
  playback: PlaybackPort,
  openIntegrations: (() => void) | undefined,
): NoticeActions {
  if (availability === 'notInstalled') return []; // the store link is the link-back drawn under the notice
  if (availability === 'needsSignIn') return [{ kind: 'button', label: text('provider.needsSignIn.action'), onPress: () => playback.signIn() }];
  if (availability === 'noProvider') return [{ kind: 'button', label: text('provider.none.action'), onPress: () => openIntegrations?.() }];
  return [];
}

function rect(r: { x: number; y: number; width: number; height: number }) {
  return { left: r.x, top: r.y, width: r.width, minHeight: r.height };
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  abs: { position: 'absolute' },
  voiceBox: { justifyContent: 'flex-end', alignItems: 'center' },
  ltrFill: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, direction: 'ltr', overflow: 'visible' },
  plate: { position: 'absolute', overflow: 'visible' },
  row: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  column: { alignSelf: 'stretch' },
  flex: { flex: 1 },
  failure: { flexDirection: 'row', alignItems: 'flex-start' },
  failureText: { flexShrink: 1 },
});
