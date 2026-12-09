// P5 · Consent (B3; spec.md v2 round 2, charter §1). A modal on the ground only: no field, no tint, ink only. A fixed top
// row with the close, scrolling content, and a fixed bottom block that never overlays it (spec §2).
//
//   · The flow is consentModel's (P5-D B); what each state draws is documentModel's. This file maps both onto the F10
//     components and performs the machine's effects through the consent modal port (the consent adapter's `modal`).
//   · Regulated text comes from one source: `held` (heldCopy ReservedSlots) or `draft` (TEST BUILD ONLY: the unapproved
//     draft of copy/testBuildDraft.ts, shown by the owner's ruling of 2026-12-08 so he sees the look and behaviour).
//   · With capture not approved (every build before M4) a missing grant draws preview_only: the proposed text under its
//     marker, and Close in place of the pair. Nothing on this page can send a grant then.
//   · Back is observed, never prevented (CMP-111): it is the machine's `close`. A foreground re-reads the status
//     (QA-020) except while a write is in flight. The ack hold delivers `proceed` only while the app is active (RA-102d).
//   · No haptic, no Alert, no storage, no canOpenURL (shadow.b3Closures). The privacy link opens the in-app reader.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import type { CatalogLanguage } from '../../app/ports/common.ts';
import type { ConsentIntent, ConsentOutcome } from '../../app/ports/consent.ts';
import type { LifecyclePort, ShellLinksPort } from '../../app/ports/shell.ts';
import {
  Announcer,
  Button,
  ConsentChoicePair,
  ConsentDocument,
  Heading,
  Icon,
  IconButton,
  Link,
  PreviewMarker,
  ProgressText,
  ReservedSlot,
  ScreenFrame,
  ScrollCue,
  Text,
  moreBelow,
  type TextScript,
} from '../../design/v2/components';
import { InlineNotice } from '../../design/v2/components/InlineNotice/InlineNotice.tsx';
import { useCopy } from '../../design/v2/copy/useCopy.ts';
import type { MotionPorts } from '../../design/v2/motion/ports.ts';
import { useMotionPolicy } from '../../design/v2/motion/useMotionPolicy.ts';
import { useTokens } from '../../design/v2/tokens/useTokens.ts';
import { PRIVACY_POLICY_LABEL } from '../../legal/legalLinks.ts';
import { initialState, step, type CompensateAnswer, type ConsentEffect, type ConsentEvent, type ConsentState, type GrantAnswer, type StatusRead } from './consentModel.ts';
import { DOCUMENT_HELD_BODY, DOCUMENT_HELD_HEADING, type P5NKey } from './copy/keys.ts';
import { documentView, regulated, screenView, type Piece, type RegulatedSource } from './documentModel.ts';

/** The modal side of the consent adapter (src/app/adapters/consentAdapter.ts `modal`), structurally. */
export interface ConsentModalPort {
  current(): { readonly requestId: string; readonly intent: ConsentIntent; readonly initial: StatusRead } | null;
  /** Settles a standing owed withdrawal first, then one fresh GET; bounded. */
  read(): Promise<StatusRead>;
  grant(o: { readonly requestId: string; readonly intent: ConsentIntent; readonly locale: CatalogLanguage }): Promise<GrantAnswer>;
  compensate(requestId: string): Promise<CompensateAnswer>;
  categories(): readonly string[];
  readonly captureApproved: boolean;
  readonly clientVersion: number;
  newRequestId(): string;
  settle(requestId: string, outcome: ConsentOutcome): void;
}

export interface ConsentPageDeps {
  readonly modal: ConsentModalPort;
  readonly lifecycle: LifecyclePort;
  readonly links: Pick<ShellLinksPort, 'openLegalDoc' | 'resolveLegalDoc'>;
  readonly motion: MotionPorts;
  /** The catalog P5 renders (the record stores it, item 53). */
  readonly language: CatalogLanguage;
  readonly regulatedSource: RegulatedSource;
  readonly insets?: { readonly top: number; readonly bottom: number };
  /** The confirmation hold (spec §0.7): 1600 ms, 3000 ms with a screen reader on. */
  readonly ackHoldMs?: number;
}

/** spec §0.7's confirmation holds (DEC-087 style named constants). */
export const ACK_HOLD_MS = 1600;
export const ACK_HOLD_SCREEN_READER_MS = 3000;

/** The composition root provides the page's ports here; the route's component reads them. */
export const ConsentPageContext = createContext<ConsentPageDeps | null>(null);

/** The route component (`P5.consent`): nothing renders until the composition root provides the ports. */
export function ConsentRoute() {
  const deps = useContext(ConsentPageContext);
  return deps === null ? null : <ConsentPage {...deps} />;
}

type Presentation = NonNullable<ReturnType<ConsentModalPort['current']>>;

/** Runs the machine: each effect through the port, each answer back as an event; nothing after unmount or a settle. */
function useConsentFlow(deps: ConsentPageDeps, presentation: Presentation | null) {
  const { modal, lifecycle } = deps;
  const holdMs = deps.ackHoldMs ?? ACK_HOLD_MS;
  const [state, setState] = useState<ConsentState | null>(() =>
    presentation === null
      ? null
      : initialState({ intent: presentation.intent, captureApproved: modal.captureApproved, clientVersion: modal.clientVersion, initial: presentation.initial }).state,
  );
  const ref = useRef(state);
  const alive = useRef(true);
  const ackPending = useRef(false);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const dispatch = useCallback((event: ConsentEvent) => {
    if (!alive.current || ref.current === null) return;
    const t = step(ref.current, event);
    ref.current = t.state;
    setState(t.state);
    t.effects.forEach(run);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run is stable through refs
  }, []);

  const run = (effect: ConsentEffect) => {
    if (presentation === null) return;
    switch (effect.type) {
      case 'read':
        void modal.read().then((result) => dispatch({ type: 'read', seq: effect.seq, result }));
        return;
      case 'grant':
        void modal.grant({ requestId: effect.requestId, intent: effect.intent, locale: deps.language }).then((answer) => dispatch({ type: 'grantAnswer', requestId: effect.requestId, answer }));
        return;
      case 'compensate':
        void modal.compensate(effect.requestId).then((answer) => dispatch({ type: 'compensateAnswer', answer }));
        return;
      case 'holdAck': {
        const timer = setTimeout(() => {
          timers.current.delete(timer);
          if (lifecycle.active()) dispatch({ type: 'ackDone' });
          else ackPending.current = true;
        }, holdMs);
        timers.current.add(timer);
        return;
      }
      case 'settle':
        modal.settle(presentation.requestId, effect.outcome);
        return;
    }
  };

  // The adapter's pre-read may already settle (a current grant): run the initial effects once.
  useEffect(() => {
    if (presentation === null) return undefined;
    const init = initialState({ intent: presentation.intent, captureApproved: modal.captureApproved, clientVersion: modal.clientVersion, initial: presentation.initial });
    init.effects.forEach(run);
    const sub = lifecycle.subscribe(() => {
      if (!lifecycle.active()) return;
      if (ackPending.current) {
        ackPending.current = false;
        dispatch({ type: 'ackDone' });
        return;
      }
      dispatch({ type: 'foreground' });
    });
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      dispatch({ type: 'close' });
      return true;
    });
    const live = timers.current;
    return () => {
      alive.current = false;
      sub();
      back.remove();
      live.forEach(clearTimeout);
      live.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per presentation
  }, []);

  return { state, dispatch };
}

export function ConsentPage(deps: ConsentPageDeps) {
  const presentation = useMemo(() => deps.modal.current(), [deps.modal]);
  const { state, dispatch } = useConsentFlow(deps, presentation);
  if (presentation === null || state === null || state.phase === 'settled') return null;
  return <ConsentSurface deps={deps} state={state} dispatch={dispatch} />;
}

const scriptOf = (language: CatalogLanguage): TextScript => (language === 'he' ? 'hebrew' : 'latin');

function ConsentSurface({ deps, state, dispatch }: { readonly deps: ConsentPageDeps; readonly state: ConsentState; readonly dispatch: (e: ConsentEvent) => void }) {
  const tokens = useTokens();
  const { base, direction } = tokens;
  const copy = useCopy();
  const tier = useMotionPolicy(deps.motion);
  const script = scriptOf(deps.language);
  const n = (key: P5NKey) => copy.text(key as never);
  const view = screenView(state, deps.regulatedSource);
  const { width } = useWindowDimensions();
  const [column, setColumn] = useState(Math.min(width - 2 * direction.layout.gutter, base.content.maxWidth));
  // The cue says "more below" from what the scroll measures at rest (viewport, content, offset), not only after a first scroll event.
  const [measure, setMeasure] = useState<{ readonly viewport: number | null; readonly content: number | null; readonly offset: number }>({ viewport: null, content: null, offset: 0 });
  const cue = measure.viewport !== null && measure.content !== null && moreBelow({ contentOffset: { x: 0, y: measure.offset }, layoutMeasurement: { width: 0, height: measure.viewport }, contentSize: { width: 0, height: measure.content } });
  const [topShown, setTopShown] = useState(state.phase !== 'checking');
  const scroll = useRef<ScrollViewInstance>(null);
  const noticeY = useRef(0);

  // checking: the ground only for feedback.progressDelay, then the top row (spec §4).
  useEffect(() => {
    if (topShown) return undefined;
    const t = setTimeout(() => setTopShown(true), base.feedback.progressDelay);
    return () => clearTimeout(t);
  }, [topShown, base.feedback.progressDelay]);

  // RA-138: entering an error state scrolls to the state notice, so it is on screen above the pair.
  const errorEntered = state.phase === 'submit_error' || state.phase === 'decline_error';
  useEffect(() => {
    if (errorEntered) scroll.current?.scrollTo({ y: noticeY.current, animated: tier !== 'still' });
  }, [errorEntered, state.offer, tier]);

  const latch = view.latched;
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    setMeasure({ viewport: layoutMeasurement.height, content: contentSize.height, offset: contentOffset.y });
  };
  const onColumn = (e: LayoutChangeEvent) => setColumn(e.nativeEvent.layout.width);
  const close = () => dispatch({ type: 'close' });
  const retry = () => dispatch({ type: 'retry' });

  /** A held R key: its heldCopy slot at the key's budget. */
  const held = (p: Extract<Piece, { kind: 'held' }>) => (
    <ReservedSlot kind="heldCopy" id={p.key} role={p.budget.role} script={script} lines={p.budget.lines} lines2x={p.budget.lines2x} />
  );

  const roleText = (p: Piece | null, role: 'body' | 'legal', tone: 'primary' | 'secondary', testID: string) => {
    if (p === null) return null;
    if (p.kind === 'held') return held(p);
    return (
      <Text role={role} script={script} tone={tone} selectable testID={testID}>
        {p.text}
      </Text>
    );
  };

  const gap = (k: '3' | '4' | '5' | '7' | '8') => <View style={{ height: base.spacing[k] }} />;
  const doc = view.document ? documentView(deps.regulatedSource, deps.modal.categories()) : null;
  const bundled = deps.links.resolveLegalDoc('privacy', deps.language) !== null;
  const hint = regulated('legal.reader.hint', deps.regulatedSource);
  const noticeText = (p: Piece) =>
    p.kind === 'held' ? (
      held(p)
    ) : (
      <InlineNotice body={p.text} script={script} testID="p5.notice" />
    );

  const content = (
    <View onLayout={onColumn}>
      {gap('7')}
      {view.title && (view.title.kind === 'held' ? held(view.title) : (
        <Heading script={script} level="display" focusOnMount testID="p5.title">
          {view.title.text}
        </Heading>
      ))}
      {view.aiLine && (
        <>
          {gap('4')}
          <View style={styles.row}>
            <Icon name="info" size="xs" tone="secondary" />
            <View style={[styles.fill, { marginStart: base.spacing['3'] }]}>{roleText(view.aiLine, 'legal', 'secondary', 'p5.aiLine')}</View>
          </View>
        </>
      )}
      {view.subtitle && (
        <>
          {gap('4')}
          {roleText(view.subtitle, 'body', 'secondary', 'p5.subtitle')}
        </>
      )}
      {view.body && (
        <>
          {gap('4')}
          {roleText(view.body, 'body', 'primary', 'p5.body')}
        </>
      )}
      {view.checkError && (
        <View testID="p5.checkError">
          {gap('7')}
          <View style={styles.row}>
            <Icon name="info" size="m" tone="secondary" />
            <View style={[styles.fill, { marginStart: base.spacing['4'] }]}>
              <Text role="body" script={script} testID="p5.checkError.text">
                {n('consent.check.error')}
              </Text>
            </View>
          </View>
          {gap('5')}
          <Button label={n('consent.retry')} variant="secondary" script={script} tier={tier} onPress={retry} testID="p5.checkError.retry" />
        </View>
      )}
      {view.notice && (
        <View onLayout={(e) => { noticeY.current = e.nativeEvent.layout.y; }}>
          {gap('7')}
          {noticeText(view.notice)}
        </View>
      )}
      {doc && (
        <>
          {gap('7')}
          {doc.kind === 'blocks' ? (
            <ConsentDocument
              blocks={doc.blocks}
              script={script}
              testID="p5.document"
              marker={
                view.marker === null ? undefined : view.marker.kind === 'held' ? (
                  held(view.marker)
                ) : (
                  <PreviewMarker label={view.marker.text} script={script} testID="p5.marker" />
                )
              }
            />
          ) : (
            <View testID="p5.document.held">
              {Array.from({ length: doc.sections }, (_, i) => (
                <View key={i} style={i > 0 ? { marginTop: base.spacing['7'] } : undefined}>
                  <ReservedSlot kind="heldCopy" id={`consent.document.${i + 1}.heading`} role={DOCUMENT_HELD_HEADING.role} script={script} lines={DOCUMENT_HELD_HEADING.lines} lines2x={DOCUMENT_HELD_HEADING.lines2x} />
                  {gap('3')}
                  <ReservedSlot kind="heldCopy" id={`consent.document.${i + 1}.body`} role={DOCUMENT_HELD_BODY.role} script={script} lines={DOCUMENT_HELD_BODY.lines} lines2x={DOCUMENT_HELD_BODY.lines2x} />
                </View>
              ))}
            </View>
          )}
        </>
      )}
      {view.version && (
        <>
          {gap('8')}
          {roleText(view.version, 'legal', 'secondary', 'p5.version')}
        </>
      )}
      {view.privacyLink && (
        <>
          {gap('5')}
          {bundled ? (
            <Link
              label={PRIVACY_POLICY_LABEL}
              script={script}
              accessibilityHint={hint.kind === 'text' ? hint.text : undefined}
              onPress={() => {
                if (!latch) deps.links.openLegalDoc('privacy');
              }}
              testID="p5.privacyLink"
            />
          ) : (
            <ReservedSlot kind="heldCopy" id="p5.privacyLink.held" role="body" script={script} lines={1} lines2x={2} />
          )}
        </>
      )}
      {gap('7')}
    </View>
  );

  const footer = <BottomBlock deps={deps} state={state} view={view} script={script} tier={tier} column={column} cue={cue} n={n} onClose={close} onRetry={retry} dispatch={dispatch} />;

  return (
    <ScreenFrame insets={deps.insets} footer={footer} testID="p5">
      {topShown && (
        <View style={[styles.topRow, { minHeight: base.topBar.height }]} testID="p5.topRow">
          <IconButton name="close" label={n('shell.modal.close')} onPress={close} testID="p5.topClose" />
        </View>
      )}
      {/* Full-bleed: the ScrollView reaches the screen edges (the frame's column is padded by the gutter), so its scrollbar sits on the
          edge and never over the text; the text is padded by contentContainerStyle. */}
      <ScrollView
        ref={scroll}
        style={[styles.fill, { marginHorizontal: -direction.layout.gutter }]}
        contentContainerStyle={{ paddingHorizontal: direction.layout.gutter }}
        onScroll={onScroll}
        onLayout={(e) => { const viewport = e.nativeEvent.layout.height; setMeasure((m) => (m.viewport === viewport ? m : { ...m, viewport })); }}
        onContentSizeChange={(_w, content) => setMeasure((m) => (m.content === content ? m : { ...m, content }))}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator
        persistentScrollbar
        testID="p5.scroll"
      >
        {content}
      </ScrollView>
    </ScreenFrame>
  );
}

function BottomBlock(p: {
  readonly deps: ConsentPageDeps;
  readonly state: ConsentState;
  readonly view: ReturnType<typeof screenView>;
  readonly script: TextScript;
  readonly tier: ReturnType<typeof useMotionPolicy>;
  readonly column: number;
  readonly cue: boolean;
  readonly n: (key: P5NKey) => string;
  readonly onClose: () => void;
  readonly onRetry: () => void;
  readonly dispatch: (e: ConsentEvent) => void;
}) {
  const { base } = useTokens();
  const { view, script, tier, n, state } = p;
  const footer = view.footer;
  const label = (pc: Piece) => (pc.kind === 'text' ? pc.text : null);
  const status = view.status === 'checking' ? n('consent.checking') : view.status === 'submitting' ? n('consent.submitting') : null;
  const ackText = footer.kind === 'ack' && footer.text.kind === 'text' ? footer.text.text : null;
  return (
    <View testID="p5.bottom">
      <ScrollCue visible={p.cue} testID="p5.scrollCue" />
      <View style={{ height: base.spacing['5'] }} />
      {status !== null && (
        <>
          <ProgressText label={status} script={script} tier={tier} align="start" testID="p5.status" />
          <View style={{ height: base.spacing['3'] }} />
        </>
      )}
      {footer.kind === 'pair' &&
        (label(footer.decline) !== null && label(footer.agree) !== null ? (
          <ConsentChoicePair
            decline={{ label: label(footer.decline)!, onPress: () => p.dispatch({ type: 'decline' }) }}
            agree={{ label: label(footer.agree)!, onPress: () => p.dispatch({ type: 'agree', requestId: p.deps.modal.newRequestId() }) }}
            columnWidth={p.column}
            script={script}
            tier={tier}
            latched={view.latched}
            offer={state.offer}
          />
        ) : (
          <ReservedSlot kind="reservedPlace" id="consent.pair" minHeight={base.cta.height * 2 + base.spacing['3']} />
        ))}
      {footer.kind === 'retryPair' &&
        (label(footer.decline) !== null ? (
          <ConsentChoicePair
            decline={{ label: label(footer.decline)!, onPress: () => p.dispatch({ type: 'decline' }) }}
            agree={{ label: n('consent.retry'), onPress: p.onRetry }}
            columnWidth={p.column}
            script={script}
            tier={tier}
            latched={view.latched}
            offer={state.offer}
          />
        ) : (
          <ReservedSlot kind="reservedPlace" id="consent.pair" minHeight={base.cta.height * 2 + base.spacing['3']} />
        ))}
      {footer.kind === 'close' && <Button label={n('consent.close.action')} variant="secondary" height="cta" align="center" script={script} tier={tier} onPress={p.onClose} testID="p5.close" />}
      {footer.kind === 'retryClose' && (
        <>
          <Button label={n('consent.retry')} variant="secondary" height="cta" align="center" script={script} tier={tier} onPress={p.onRetry} testID="p5.retry" />
          <View style={{ height: base.spacing['3'] }} />
          <Button label={n('consent.close.action')} variant="text" align="center" script={script} tier={tier} onPress={p.onClose} testID="p5.close" />
        </>
      )}
      {footer.kind === 'ack' && (
        <View style={[styles.row, { minHeight: base.cta.height }]} testID="p5.ack">
          <Icon name="check" size="s" tone="primary" />
          <View style={[styles.fill, { marginStart: base.spacing['3'] }]}>
            {ackText !== null ? (
              <Text role="body" script={script} testID="p5.ack.text">
                {ackText}
              </Text>
            ) : (
              footer.kind === 'ack' &&
              footer.text.kind === 'held' && <ReservedSlot kind="heldCopy" id={footer.text.key} role={footer.text.budget.role} script={script} lines={footer.text.budget.lines} lines2x={footer.text.budget.lines2x} />
            )}
          </View>
        </View>
      )}
      <Announcer message={ackText} />
      <View style={{ height: base.spacing['5'] }} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  topRow: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' },
});
