// P4 · Receipt, "why this music" (B2 P4 spec §1–§4, charter §1–§4). A modal document, typographic and quiet, ink only:
// the item, then why, then where it came from, then the set's aims, then the limits. No field, no colour, no rail,
// no TrajectoryFigure, no motion, no loading state.
//
//   · It reads two ports: the receipt source (the current set's codes and aims, the playing cover, the install
//     probe and the link-back) and HealthStatePort (the grant, and Manage in Health Connect). Both are read through
//     useSyncExternalStore, so a grant withdrawn while the page is open removes Why and the readings without a remount.
//   · receiptModel decides every block; the page only draws what it returns.
//   · Every R key renders as a held ReservedSlot at its budget (F3-B): no regulated text exists in this tree. The AI
//     line and the medical lines are the shared held components, never legalCopy.ts. N keys come from `copy`.
//   · Back and Close dismiss; nothing here prevents back (CMP-111).

import React, { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AiDisclosure } from '../../design/v2/components/AiDisclosure/AiDisclosure.tsx';
import { AttributionSlot } from '../../design/v2/components/AttributionSlot/AttributionSlot.tsx';
import { CoverArt } from '../../design/v2/components/CoverArt/CoverArt.tsx';
import { InlineNotice } from '../../design/v2/components/InlineNotice/InlineNotice.tsx';
import { Link } from '../../design/v2/components/Link/Link.tsx';
import { LinkBack } from '../../design/v2/components/LinkBack/LinkBack.tsx';
import { MedicalDisclaimer } from '../../design/v2/components/MedicalDisclaimer/MedicalDisclaimer.tsx';
import { ReservedSlot } from '../../design/v2/components/ReservedSlot/ReservedSlot.tsx';
import { Text, type TextScript, type TypeRole } from '../../design/v2/components/Text/Text.tsx';
import { TopBar } from '../../design/v2/components/TopBar/TopBar.tsx';
import { TrackMeta } from '../../design/v2/components/TrackMeta/TrackMeta.tsx';
import { useTokens } from '../../design/v2/tokens/useTokens.ts';
import { useCopy } from '../../design/v2/copy/useCopy.ts';
import { useChromeRects } from '../P1/navigation/useChromeRects.ts';
import { AttainmentBar } from './components/AttainmentBar.tsx';
import { CeilingBar } from './components/CeilingBar.tsx';
import { HELD_BUDGET, LOCKED, N_KEYS, READINGS_ACTIVITY_WATCH, TEMPO_KEY, TRUST_KEY, WHY_KEYS, type HeldBudget, type ReceiptNKey } from './copy/keys.ts';
import { buildReceipt, type ReceiptAims, type ReceiptBasis, type ReceiptItem, type ReceiptWhy } from './model/receiptModel.ts';
import type { ReceiptPorts } from './model/receiptSource.ts';

export interface ReceiptPageProps {
  readonly trackId: string;
  readonly ports: ReceiptPorts;
  /** The N keys' text, from the root's copy port (or a catalog, in the lab). */
  readonly copy: (key: ReceiptNKey) => string;
  readonly script: TextScript;
  readonly onClose: () => void;
  /** The status bar's height, above the TopBar. */
  readonly topInset?: number;
  /** The strip's clearance at the bottom (useChromeRects().strip). */
  readonly bottomInset?: number;
  /** The closed why Map; WHY_KEYS unless a test or the lab passes its own. */
  readonly whyKeys?: ReadonlyMap<string, string>;
  /** The lab's marker on held slots. */
  readonly labTag?: string;
}

const HELD = () => null;

/** The composition root (P1's AppRoot) provides P4's ports here: the receipt source, HealthStatePort and the logos. */
export const ReceiptPortsContext = createContext<ReceiptPorts | null>(null);

interface RouteLikeProps {
  readonly route?: { readonly params?: { readonly trackId?: unknown } };
  readonly navigation?: { goBack(): void };
}

/**
 * The route's screen: P4.receipt {trackId}, a modal over the strip (P1-L B). It reads the params and goBack from
 * the navigator, the ports from ReceiptPortsContext, the N text from the copy port and the strip's clearance from
 * useChromeRects. A missing or malformed trackId reads as stale (receiptModel fails it closed).
 */
export function ReceiptRoute(props: object) {
  const { route, navigation } = props as RouteLikeProps;
  const ports = useContext(ReceiptPortsContext);
  if (ports === null) throw new Error('P4.receipt was rendered with no ReceiptPortsContext above (the composition root provides it)');
  const copyPort = useCopy();
  const rects = useChromeRects();
  const raw = route?.params?.trackId;
  const trackId = typeof raw === 'string' ? raw : '';
  const copy = (key: ReceiptNKey) => copyPort.text(key);
  // The copy port resolves only en (and the en-XA pseudo-locale) until the cutover (D4-B), so the page sets Latin.
  return (
    <ReceiptPage
      trackId={trackId}
      ports={ports}
      copy={copy}
      script="latin"
      onClose={() => navigation?.goBack()}
      bottomInset={rects?.strip?.height ?? 0}
    />
  );
}

export function ReceiptPage({ trackId, ports, copy, script, onClose, topInset = 0, bottomInset = 0, whyKeys = WHY_KEYS, labTag }: ReceiptPageProps) {
  const tokens = useTokens();
  const { source, healthState } = ports;
  const view = useSyncExternalStore(source.subscribe, source.view);
  const grant = useSyncExternalStore(healthState.subscribe, () => healthState.view().grant);

  useEffect(() => {
    source.probe().catch(() => undefined);
  }, [source]);

  const receipt = useMemo(
    () => buildReceipt({ trackId, set: view.set, grant, playingTrackId: view.playingTrackId, cover: view.cover, whyKeys }),
    [trackId, view, grant, whyKeys],
  );

  const s = tokens.base.spacing;
  const gutter = tokens.direction.layout.gutter;
  const held = (id: string, role: TypeRole, budget: HeldBudget) => (
    <ReservedSlot kind="heldCopy" id={id} role={role} script={script} lines={budget[script]} lines2x={budget[script] * 2} tag={labTag} />
  );

  return (
    <View testID="receipt" style={[styles.fill, { backgroundColor: tokens.color.ground.hex }]}>
      <TopBar
        variant="modal"
        title={copy(N_KEYS.title)}
        close={{ label: copy(N_KEYS.close), onPress: onClose }}
        script={script}
        topInset={topInset}
        testID="receipt.topBar"
      />
      <View testID="receipt.aiRow" style={{ paddingHorizontal: gutter, paddingVertical: s['3'] }}>
        <AiDisclosure copy={HELD} script={script} labTag={labTag} testID="receipt.ai" />
      </View>
      <ScrollView testID="receipt.scroll" contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: s['7'], paddingBottom: bottomInset + s['7'] }}>
        {receipt.kind === 'stale' ? (
          <InlineNotice body={copy(N_KEYS.stale)} script={script} testID="receipt.stale" />
        ) : (
          <>
            <Item item={receipt.item} ports={ports} copy={copy} script={script} installed={view.spotifyInstalled} />
            {receipt.why && <Why why={receipt.why} copy={copy} script={script} held={held} />}
            <Basis basis={receipt.basis} ports={ports} copy={copy} script={script} held={held} />
            <Aims aims={receipt.aims} copy={copy} script={script} held={held} />
            <View testID="receipt.foot" style={{ marginTop: s['9'] }}>
              <MedicalDisclaimer copy={HELD} script={script} labTag={labTag} testID="receipt.medical" />
              <View style={{ marginTop: s['5'] }}>{held(TRUST_KEY, 'legal', HELD_BUDGET.trust)}</View>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

type Held = (id: string, role: TypeRole, budget: HeldBudget) => React.ReactElement;

interface SectionProps {
  readonly copy: (key: ReceiptNKey) => string;
  readonly script: TextScript;
}

function SectionHead({ label, script, testID }: { readonly label: string; readonly script: TextScript; readonly testID: string }) {
  const tokens = useTokens();
  return (
    <View style={{ marginBottom: tokens.base.spacing['4'] }}>
      <Text role="label" script={script} tone="secondary" testID={testID}>{label}</Text>
    </View>
  );
}

function Item({ item, ports, copy, script, installed }: SectionProps & { readonly item: ReceiptItem; readonly ports: ReceiptPorts; readonly installed: boolean | null }) {
  const tokens = useTokens();
  const s = tokens.base.spacing;
  const { source } = ports;
  const label = installed === null ? null : installed ? LOCKED.openApp : LOCKED.getApp;
  const openLink = () => (installed ? source.openItem(item.uri) : source.openStoreListing(item.uri));
  return (
    <View testID="receipt.item">
      {item.cover && (
        <View style={{ marginBottom: s['5'] }}>
          <CoverArt cover={item.cover} side={s['11']} accessibilityLabel={item.title ?? copy(N_KEYS.unknownTitle)} onPress={() => source.openItemWeb(item.uri)} accessibilityHint={copy(N_KEYS.titleHint)} testID="receipt.cover" />
        </View>
      )}
      <TrackMeta
        title={item.title}
        artist={item.artist}
        fallback={{ title: copy(N_KEYS.unknownTitle), artist: copy(N_KEYS.unknownArtist) }}
        script={script}
        variant="full"
        onTitlePress={() => source.openItemWeb(item.uri)}
        titleHint={copy(N_KEYS.titleHint)}
        testID="receipt.trackMeta"
      />
      <View style={[styles.row, { marginTop: s['4'], minHeight: tokens.base.target.min }]}>
        <AttributionSlot size="m" logos={ports.spotifyLogos} label={LOCKED.spotify} testID="receipt.attribution" />
        <View style={{ marginStart: s['5'] }}>
          <LinkBack
            label={label}
            script={script}
            onPress={openLink}
            accessibilityHint={copy(installed ? N_KEYS.linkBackHintApp : N_KEYS.linkBackHintStore)}
            testID="receipt.linkBack"
          />
        </View>
      </View>
    </View>
  );
}

function Why({ why, copy, script, held }: SectionProps & { readonly why: ReceiptWhy; readonly held: Held }) {
  const s = useTokens().base.spacing;
  return (
    <View testID="receipt.why" style={{ marginTop: s['8'] }}>
      <SectionHead label={copy(N_KEYS.sectionWhy)} script={script} testID="receipt.why.head" />
      {held(why.whyKey, 'body', HELD_BUDGET.why)}
      <View style={{ marginTop: s['3'] }}>{held(why.confidenceKey, 'body', HELD_BUDGET.confidence)}</View>
    </View>
  );
}

function Basis({ basis, ports, copy, script, held }: SectionProps & { readonly basis: ReceiptBasis; readonly ports: ReceiptPorts; readonly held: Held }) {
  const s = useTokens().base.spacing;
  const empty = !basis.basisKey && !basis.kindKey && !basis.activityKey && basis.readingsKeys.length === 0;
  if (empty) return null;
  return (
    <View testID="receipt.basis" style={{ marginTop: s['8'] }}>
      <SectionHead label={copy(N_KEYS.sectionBasis)} script={script} testID="receipt.basis.head" />
      {basis.basisKey && held(basis.basisKey, 'body', HELD_BUDGET.basis)}
      {basis.kindKey && <Line text={copy(N_KEYS.kindDiscovery)} script={script} testID="receipt.kind" />}
      {basis.activityKey && <Line text={copy(N_KEYS.activityDriven)} script={script} testID="receipt.activity" />}
      {basis.readingsKeys.map((key) => (
        <View key={key} style={{ marginTop: s['3'] }}>
          {held(key, 'caption', key === READINGS_ACTIVITY_WATCH ? HELD_BUDGET.activityWatch : HELD_BUDGET.readings)}
        </View>
      ))}
      {basis.manageHc && (
        <View style={{ marginTop: s['3'] }}>
          <Link
            label={copy(N_KEYS.manageHc)}
            script={script}
            accessibilityHint={copy(N_KEYS.manageHcHint)}
            onPress={() => { ports.healthState.openHcPermissions().catch(() => false); }}
            testID="receipt.manageHc"
          />
        </View>
      )}
    </View>
  );
}

function Aims({ aims, copy, script, held }: SectionProps & { readonly aims: ReceiptAims; readonly held: Held }) {
  const s = useTokens().base.spacing;
  const gap = { marginTop: s['5'] };
  let body: React.ReactNode;
  if (aims.mode === 'readings') {
    body = (
      <>
        {aims.tempoBandKey && held(aims.tempoBandKey, 'body', HELD_BUDGET.tempoBand)}
        {aims.cadence && <Line text={copy(N_KEYS.activityCadence)} script={script} testID="receipt.cadence" />}
      </>
    );
  } else if (aims.mode === 'music' && (aims.tempoBpm !== null || aims.energy || aims.acoustic !== null || aims.instrumental !== null || aims.brightness !== null || aims.cadence)) {
    body = (
      <>
        {aims.tempoBpm !== null && held(TEMPO_KEY, 'body', HELD_BUDGET.tempo)}
        {aims.cadence && <Line text={copy(N_KEYS.activityCadence)} script={script} testID="receipt.cadence" />}
        {aims.energy && (
          <View style={gap}>
            <CeilingBar
              label={copy(N_KEYS.aimEnergy)}
              lowWord={copy(N_KEYS.aimEnergyLow)}
              highWord={copy(N_KEYS.aimEnergyHigh)}
              floor={aims.energy.floor}
              ceiling={aims.energy.ceiling}
              legend={copy(N_KEYS.legendCeiling)}
              script={script}
              testID="receipt.energy"
            />
          </View>
        )}
        {aims.acoustic !== null && (
          <View style={gap}>
            <AttainmentBar label={copy(N_KEYS.aimAcoustic)} lowWord={copy(N_KEYS.aimAcousticLow)} highWord={copy(N_KEYS.aimAcousticHigh)} value={aims.acoustic} script={script} testID="receipt.acoustic" />
          </View>
        )}
        {aims.instrumental !== null && (
          <View style={gap}>
            <AttainmentBar label={copy(N_KEYS.aimInstrumental)} lowWord={copy(N_KEYS.aimInstrumentalLow)} highWord={copy(N_KEYS.aimInstrumentalHigh)} value={aims.instrumental} script={script} testID="receipt.instrumental" />
          </View>
        )}
        {aims.brightness !== null && (
          <View style={gap}>
            <AttainmentBar label={copy(N_KEYS.aimBrightness)} value={aims.brightness} script={script} testID="receipt.brightness" />
          </View>
        )}
      </>
    );
  } else {
    body = <Line text={copy(N_KEYS.partialAims)} script={script} tone="secondary" testID="receipt.partialAims" />;
  }
  return (
    <View testID="receipt.aims" style={{ marginTop: s['8'] }}>
      <SectionHead label={copy(N_KEYS.sectionAims)} script={script} testID="receipt.aims.head" />
      {body}
    </View>
  );
}

function Line({ text, script, tone = 'primary', testID }: { readonly text: string; readonly script: TextScript; readonly tone?: 'primary' | 'secondary'; readonly testID: string }) {
  const s = useTokens().base.spacing;
  return (
    <View style={{ marginTop: s['2'] }}>
      <Text role="body" script={script} tone={tone} testID={testID}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
});
