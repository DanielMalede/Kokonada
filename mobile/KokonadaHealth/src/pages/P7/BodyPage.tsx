// P7 · Body (spec.md v2; charter §1, §3, §4). ONE JOB: with a current grant only, show a person their own body
// readings, each plainly with its source and age, and say in one word how Kokonada reads them, never as a diagnosis.
//   · A ledger, not a dashboard: the StateHeadline, then the Heart rate and Sleep sections of MetricRows, the
//     manage-Health-Connect link, the Refresh row and the held legal lines. No gauge, chart, ring or value colour.
//   · Every state comes from the BodyPort (src/app/ports/body.ts); the page imports no client, no legalCopy.ts and
//     nothing under src/health (charter §1 "Never"). The model (model/bodyModel.ts) fails closed: no number without
//     a current grant.
//   · Refresh on focus (the port keeps it to once per window) and from the text Button. No RefreshControl.
//   · R keys stay held (ReservedSlot); the N keys the catalogs do not carry yet (copy/keys.ts P7_PENDING_KEYS)
//     resolve to nothing and hold their line.

import React, { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { BodyPort } from '../../app/ports/body.ts';
import {
  AiDisclosure,
  Button,
  EmptyState,
  Link,
  MedicalDisclaimer,
  ProgressText,
  ReservedSlot,
  Text,
  type TextScript,
} from '../../design/v2/components/index.ts';
import { InlineNotice } from '../../design/v2/components/InlineNotice/index.ts';
import type { CopyArgs } from '../../design/v2/copy/CopyPort.ts';
import { useCopy } from '../../design/v2/copy/useCopy.ts';
import type { MotionTier } from '../../design/v2/motion/useMotionPolicy.ts';
import { useTokens } from '../../design/v2/tokens/useTokens.ts';
import { useScreenFocus } from '../P1/navigation/useScreenFocus.ts';
import { MetricRow } from './components/MetricRow.tsx';
import { StateHeadline } from './components/StateHeadline.tsx';
import { deriveBodyModel, type RowModel, type RowUnit } from './model/bodyModel.ts';

/** How often the ages re-render while the page is focused. */
const AGE_TICK_MS = 30_000;

export interface BodyPageProps {
  readonly port: BodyPort;
  readonly tier: MotionTier;
  /** The screen is focused (P1's screen layout): a focus refresh goes out on each focus. */
  readonly focused: boolean;
  /** The wall clock, for ages; Date.now by default. */
  readonly now?: () => number;
  /** The lab's marker on held slots, passed by the lab scene only. */
  readonly labTag?: string;
}

/** A resolved copy lookup: an N key's text, or null when the key is R (held), undeclared or has no text yet. */
function useLookup() {
  const copy = useCopy();
  return useMemo(() => {
    const maybe = (key: string, args?: CopyArgs): string | null => {
      try {
        const r = copy.resolve(key, args);
        return r.kind === 'text' ? r.text : null;
      } catch {
        return null;
      }
    };
    const script: TextScript = (copy.locale as string) === 'he' ? 'hebrew' : 'latin';
    return { maybe, script };
  }, [copy]);
}

const minutes = (ms: number) => Math.floor(ms / 60_000);
const UNIT_KEY: Readonly<Record<RowUnit, string>> = { bpm: 'body.unit.bpm', ms: 'body.unit.ms', min: 'body.unit.min' };
const SOURCE_KEY = { sensor: 'body.source.sensor', healthConnect: 'body.source.healthConnect' } as const;

export function BodyPage({ port, tier, focused, now = Date.now, labTag }: BodyPageProps) {
  const tokens = useTokens();
  const { maybe, script } = useLookup();
  const view = useSyncExternalStore(port.subscribe, port.view);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (focused) port.refresh('focus');
  }, [focused, port]);
  useEffect(() => {
    if (!focused) return undefined;
    const id = setInterval(() => setTick((n) => n + 1), AGE_TICK_MS);
    return () => clearInterval(id);
  }, [focused]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const m = useMemo(() => deriveBodyModel(view, now()), [view, now, tick]);
  const s = tokens.base.spacing;
  const age = (ms: number | null, stale = false): string | null =>
    ms === null ? null : maybe(stale ? 'body.lastUpdated' : 'body.age', { minutes: minutes(ms) });
  const copyLookup = (key: string) => maybe(key);

  const rowOf = (r: RowModel) => (
    <MetricRow
      key={r.id}
      label={maybe(r.labelKey) ?? ''}
      value={r.value}
      unit={maybe(UNIT_KEY[r.unit]) ?? undefined}
      emptyText={maybe(r.emptyKey)}
      meta={[
        r.live ? maybe('body.live') : null,
        r.source === null ? null : maybe(SOURCE_KEY[r.source]),
        r.value === null ? null : age(r.ageMs, r.stale),
      ].filter((x): x is string => x !== null)}
      script={script}
      labTag={labTag}
      testID={`body.row.${r.id}`}
    />
  );

  const notice = m.notice === null ? null : (
    <View style={{ marginTop: s['7'] }}>
      <InlineNotice
        testID="body.notice"
        body={maybe(m.notice.key) ?? ''}
        script={script}
        actions={m.notice.retry ? [{ kind: 'button', label: maybe('body.error.retry') ?? '', onPress: () => port.refresh('button') }] : []}
      />
    </View>
  );

  const refreshRow = (
    <View testID="body.refreshRow" style={[styles.refreshRow, { marginTop: s['7'], minHeight: tokens.base.target.min }]}>
      <View style={styles.grow}>
        {m.refreshing ? (
          <ProgressText label={maybe('body.refreshing') ?? ''} script={script} tier={tier} align="start" testID="body.refreshing" />
        ) : m.updatedAgeMs === null ? null : (
          <Text role="caption" script={script} tone="secondary" testID="body.updated">
            {maybe(m.updatedStale ? 'body.lastUpdated' : 'body.updated', { minutes: minutes(m.updatedAgeMs) }) ?? ''}
          </Text>
        )}
      </View>
      {m.refreshing ? null : (
        <Button label={maybe('body.refresh') ?? ''} variant="text" script={script} tier={tier} onPress={() => port.refresh('button')} testID="body.refresh" />
      )}
    </View>
  );

  const legal = (
    <View style={{ marginTop: s['9'] }}>
      <MedicalDisclaimer copy={copyLookup} script={script} labTag={labTag} testID="body.medical" />
    </View>
  );

  let body: React.ReactNode;
  if (m.mode === 'noGrant' || m.mode === 'staleGrant') {
    const titleKey = m.mode === 'noGrant' ? 'body.consent.required.title' : 'body.consent.stale.title';
    const title = maybe(titleKey);
    body = (
      <View testID="body.consent" style={{ marginTop: s['7'] }}>
        {title !== null ? (
          <Text role="title" script={script} testID="body.consent.title">{title}</Text>
        ) : (
          <ReservedSlot kind="heldCopy" id={titleKey} role="title" script={script} lines={3} lines2x={6} tag={labTag} testID="body.consent.title.held" />
        )}
        <ReservedSlot kind="reservedPlace" id="body.consent.action" minHeight={tokens.base.target.min} tag={labTag} testID="body.consent.action" />
      </View>
    );
  } else if (m.mode === 'loading') {
    body = (
      <View style={{ marginTop: s['7'] }}>
        {m.refreshing ? <ProgressText label={maybe('body.refreshing') ?? ''} script={script} tier={tier} align="start" testID="body.loading" /> : null}
        {notice}
      </View>
    );
  } else if (m.mode === 'noSource') {
    const title = maybe('body.empty.noSource.title') ?? undefined;
    const text = maybe('body.empty.noSource.body');
    const action = <ReservedSlot kind="reservedPlace" id="body.empty.noSource.action" minHeight={tokens.base.target.min} tag={labTag} />;
    body = (
      <View style={{ marginTop: s['7'] }}>
        {text !== null ? (
          <EmptyState title={title} body={text} script={script} tier={tier} reserved={action} testID="body.noSource" />
        ) : (
          <View testID="body.noSource">
            <ReservedSlot kind="heldCopy" id="body.empty.noSource.body" role="body" script={script} lines={2} lines2x={4} tag={labTag} />
            {action}
          </View>
        )}
        {notice}
        {refreshRow}
      </View>
    );
  } else {
    const headlineAge = m.headline === null ? null : age(m.headline.ageMs);
    const confidence = m.headline?.confidenceKey ? maybe(m.headline.confidenceKey) : null;
    body = (
      <View>
        {m.headline === null ? null : (
          <View style={{ marginTop: s['7'] }}>
            <StateHeadline
              readAs={(() => {
                const word = maybe(m.headline.wordKey);
                return word === null ? null : maybe('body.state.readAs', { word });
              })()}
              meta={confidence === null || headlineAge === null ? null : maybe('body.headline.meta', { confidence, age: headlineAge })}
              age={headlineAge}
              script={script}
              labTag={labTag}
              testID="body.headline"
            />
          </View>
        )}
        {notice}
        {m.accessPartial ? (
          <View style={{ marginTop: s['7'] }}>
            <InlineNotice testID="body.access" body={maybe('body.access.partial') ?? ''} script={script} />
            {/* CMP-071: the action to P6.integrations is a place until P6 exists in navigation. */}
            <ReservedSlot kind="reservedPlace" id="body.access.action" minHeight={tokens.base.target.min} tag={labTag} testID="body.access.action" />
          </View>
        ) : null}
        <View testID="body.section.heartRate" style={{ marginTop: s['8'] }}>
          <Text role="label" script={script} tone="secondary">{maybe('body.section.heartRate') ?? ''}</Text>
          {m.heart.map(rowOf)}
        </View>
        <View testID="body.section.sleep" style={{ marginTop: s['8'] }}>
          <Text role="label" script={script} tone="secondary">{maybe('body.section.sleep') ?? ''}</Text>
          {m.sleep.night === null ? null : (
            <Text role="caption" script={script} tone="secondary" testID="body.sleep.night">{maybe('body.sleep.night', { date: m.sleep.night }) ?? ''}</Text>
          )}
          {m.sleep.rows.map(rowOf)}
        </View>
        {m.garmin === null ? null : (
          <View testID="body.section.garmin" style={{ marginTop: s['8'] }}>
            <View style={styles.garminHead}>
              <Text role="label" script={script} tone="secondary">{maybe('body.section.garmin') ?? ''}</Text>
              {m.garmin.model === null ? null : (
                <View style={{ marginStart: s['3'] }}>
                  <Text role="label" script={script} tone="secondary" testID="body.garmin.model">{m.garmin.model}</Text>
                </View>
              )}
            </View>
            <MetricRow label={maybe('body.garmin.bodyBattery') ?? ''} value={m.garmin.bodyBattery} emptyText={null} meta={[]} script={script} labTag={labTag} testID="body.row.bodyBattery" />
          </View>
        )}
        {m.manageHc ? (
          <View style={{ marginTop: s['7'] }}>
            <Link label={maybe('body.manageHc') ?? ''} script={script} onPress={() => { port.openHcPermissions().catch(() => false); }} testID="body.manageHc" />
          </View>
        ) : null}
        {refreshRow}
      </View>
    );
  }

  return (
    <ScrollView testID="body.page" contentContainerStyle={{ paddingHorizontal: tokens.direction.layout.gutter, paddingBottom: s['7'] }}>
      <View style={{ marginTop: s['7'] }}>
        <AiDisclosure copy={copyLookup} script={script} labTag={labTag} testID="body.ai" />
      </View>
      {body}
      {legal}
    </ScrollView>
  );
}

/** What the composition root provides above the Body route (P1's AppRoot). */
export interface BodyRouteDeps {
  readonly port: BodyPort;
  readonly tier: MotionTier;
}

export const BodyRouteContext = createContext<BodyRouteDeps | null>(null);

/** The route component: reads its port from BodyRouteContext and its focus from P1's screen layout. */
export function BodyRoute() {
  const deps = useContext(BodyRouteContext);
  if (deps === null) throw new Error('BodyRoute was rendered with no BodyRouteContext above (the composition root provides it)');
  const focused = useScreenFocus();
  return <BodyPage port={deps.port} tier={deps.tier} focused={focused} />;
}

const styles = StyleSheet.create({
  grow: { flexGrow: 1, flexShrink: 1 },
  refreshRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  garminHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' },
});
