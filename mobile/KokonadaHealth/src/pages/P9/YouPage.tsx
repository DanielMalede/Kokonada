// P9 · You and Vault (`P9.you`, pushed from the TopBar avatar; B3 P9 spec §2–§5, charter §3–§4). A person's
// rights come first (withdraw, download, the other requests, the age-check consent, delete), each as easy as the
// choice that made it; then connections and preferences; then About and Log out.
//
//   · Reads on focus (QA-020): identity, the consent status, the lanes, Health Connect's grant. A standing owed
//     marker reads `you.withdrawing` and runs settleOwed() (item 112); never On while it stands.
//   · A right runs only from rightsMachine.confirm() on an open Dialog (the Download row has no Dialog: the
//     system's save dialog is its confirm). Nothing runs on mount or on focus.
//   · Every R key is held (ReservedSlot) until M4; where a component takes a string (a Button label, a Dialog's
//     title, body and action), a held key passes the copy port's ellipsis, never a guess.
//   · No haptic, no Alert, no tint on a rights control, no disabled look, no canOpenURL (P5 §0.7).

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { AccountIdentity, AccountPort, IdentityRead } from '../../app/ports/account.ts';
import type { ConsentPort, ConsentStatus } from '../../app/ports/consent.ts';
import type { IntegrationsPort, IntegrationsStatus } from '../../app/ports/integrations.ts';
import type { PreferencesPort } from '../../app/ports/preferences.ts';
import type { ConnectionPort } from '../../app/ports/shell.ts';
import {
  Avatar, Button, Dialog, Icon, Link, ListRow, ProgressText, ReservedSlot, ScreenFrame, Skeleton, StatusMark, Text, Toggle, TopBar,
  type FrameInsets, type IconName, type TextScript,
} from '../../design/v2/components/index.ts';
import { InlineNotice } from '../../design/v2/components/InlineNotice/index.ts';
import { useCopy } from '../../design/v2/copy/useCopy.ts';
import { useMotionPolicy } from '../../design/v2/motion/useMotionPolicy.ts';
import type { MotionPorts } from '../../design/v2/motion/ports.ts';
import { useTokens } from '../../design/v2/tokens/useTokens.ts';
import { PRIVACY_POLICY_LABEL } from '../../legal/legalLinks.ts';
import { AGE_DIALOG_BODY, DELETE_DIALOG_BODY, R_BUDGETS, type YouNKey, type YouRKey } from './copy/keys.ts';
import { createRightsMachine, type EndedReason, type RightsDialog, type RightsMachine } from './rightsMachine.ts';
import { connectionsSummary, healthView, identityView } from './youModel.ts';
import { T_BOUND_MS } from './bound.ts';

/** P9's navigation, bound by the composition root to P1's navigator and boot machine. */
export interface YouNav {
  back(): void;
  /** → `P6.integrations`. */
  openIntegrations(): void;
  /** → `P14.about`. */
  openAbout(): void;
  /** The session ended from this page: P1's LOGGED_OUT or ACCOUNT_DELETED. */
  ended(reason: EndedReason): void;
  /** TEST BUILD ONLY: opens P5's draft in preview (no network write). Absent everywhere else: no row is drawn. */
  previewConsent?(): void;
}

/** Every port P9 reads; the composition root builds it once (src/app/adapters/*). */
export interface YouPorts {
  readonly account: AccountPort;
  readonly consent: ConsentPort;
  readonly integrations: Pick<IntegrationsPort, 'status' | 'healthConnect' | 'heartRateDevice'>;
  readonly preferences: PreferencesPort;
  readonly connection: ConnectionPort;
  readonly motion: MotionPorts;
  readonly nav: YouNav;
  readonly insets?: FrameInsets;
}

/** Provided by the composition root above P9's route (route.ts reads it). */
export const YouPortsContext = createContext<YouPorts | null>(null);

export function useYouPorts(): YouPorts {
  const ports = useContext(YouPortsContext);
  if (ports === null) throw new Error('P9 was rendered with no YouPortsContext above it (the composition root provides it)');
  return ports;
}

export interface YouPageProps {
  readonly ports: YouPorts;
  /** The screen is focused (useScreenFocus): each focus re-reads (QA-020). */
  readonly focused: boolean;
}

type Notice = { readonly kind: 'mailNone' } | null;

function useMachineState(machine: RightsMachine) {
  return useSyncExternalStore(useCallback((l: () => void) => machine.subscribe(l), [machine]), () => machine.state());
}

export function YouPage({ ports, focused }: YouPageProps) {
  const copy = useCopy();
  const tokens = useTokens();
  const tier = useMotionPolicy(ports.motion);
  const script: TextScript = copy.locale.startsWith('he') ? 'hebrew' : 'latin';
  const { spacing } = tokens.base;
  const t = (key: YouNKey, args?: Readonly<Record<string, string>>) => copy.text(key, args);
  /** A held key passed where a component needs a string: the text once approved, else the port's ellipsis. */
  const s = (key: YouRKey) => {
    const r = copy.resolve(key);
    return r.kind === 'text' ? r.text : '…';
  };

  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const [identity, setIdentity] = useState<IdentityRead | null>(null);
  const lastGood = useRef<AccountIdentity | null>(null);
  const [consent, setConsent] = useState<ConsentStatus | null>(null);
  const [lanes, setLanes] = useState<IntegrationsStatus | null | 'pending'>('pending');
  const [hcGranted, setHcGranted] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [pendingShown, setPendingShown] = useState(false);

  const readConsent = useCallback(async () => {
    let status = await ports.consent.status().catch((): ConsentStatus => ({ grant: 'unknown', owed: false, currentVersion: null }));
    if (alive.current) setConsent(status);
    if (status.owed) {
      // (item 112) The owed send, then a re-read; the marker clears only on the server's confirmation.
      await ports.consent.settleOwed().catch(() => 'blocked' as const);
      status = await ports.consent.status().catch((): ConsentStatus => ({ grant: 'unknown', owed: true, currentVersion: null }));
      if (alive.current) setConsent(status);
    }
  }, [ports.consent]);

  const readIdentity = useCallback(async () => {
    const read = await ports.account.identity();
    if (!alive.current) return;
    if (read.kind === 'loaded') lastGood.current = read.identity;
    setIdentity(read);
  }, [ports.account]);

  const readLanes = useCallback(async () => {
    const [status, granted] = await Promise.all([
      ports.integrations.status().catch(() => null),
      ports.integrations.healthConnect.granted().catch(() => 'none' as const),
    ]);
    if (!alive.current) return;
    setLanes(status);
    setHcGranted(granted !== 'none');
  }, [ports.integrations]);

  const machine = useMemo(
    () => createRightsMachine({
      account: ports.account,
      owed: () => consentRef.current?.owed === true,
      settleOwed: () => ports.consent.settleOwed(),
      onEnded: (reason) => ports.nav.ended(reason),
      onConsentChanged: () => { void readConsent(); },
      boundMs: T_BOUND_MS,
    }),
    // The machine lives for the page; its ports are the composition root's, built once.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one machine per mounted page (rights in flight survive a re-render)
    [],
  );
  const consentRef = useRef<ConsentStatus | null>(null);
  consentRef.current = consent;
  const rights = useMachineState(machine);

  // QA-020: every focus re-reads. Reads only: no right runs here.
  useEffect(() => {
    if (!focused) return;
    void readIdentity();
    void readConsent();
    void readLanes();
  }, [focused, readIdentity, readConsent, readLanes]);

  useEffect(() => {
    const timer = setTimeout(() => { if (alive.current) setPendingShown(true); }, tokens.base.feedback.progressDelay);
    return () => clearTimeout(timer);
  }, [tokens.base.feedback.progressDelay]);

  const connection = useSyncExternalStore(useCallback((l: () => void) => ports.connection.subscribe(l), [ports.connection]), () => ports.connection.view());
  const reachable = connection.status === 'up';
  const livingBackground = useSyncExternalStore(useCallback((l: () => void) => ports.preferences.subscribe(l), [ports.preferences]), () => ports.preferences.livingBackground());

  const health = healthView(consent, rights.running === 'withdraw');
  const who = identityView(identity, lastGood.current);
  const strap = ports.integrations.heartRateDevice.view();
  const summary = lanes === 'pending' ? null : connectionsSummary(lanes, strap.state === 'none' ? null : strap.label);
  const blocked = rights.running !== null || rights.loggingOut;

  /** Why a network right cannot be pressed now, or null. */
  const reasonFor = (right: 'export' | 'delete' | 'ageConsent'): YouNKey | null => {
    if (rights.running === 'export' && right === 'export') return null;
    if (blocked) return 'you.busy.reason';
    if (!reachable) return 'you.needsReach';
    return null;
  };

  const onHealthAction = () => {
    if (health.action === 'withdraw') {
      if (reachable) machine.open('withdraw');
    } else if (health.action === 'turnOn' || health.action === 'review') {
      const intent = health.action === 'turnOn' ? 'enableEstimate' : 'renew';
      void ports.consent.request({ intent, origin: 'person' }).finally(() => { void readConsent(); });
    } else if (health.action === 'retry') {
      void readConsent();
    }
  };

  const openRight = (dialog: RightsDialog, right: 'delete' | 'ageConsent') => {
    if (reasonFor(right) !== null) return;
    machine.open(dialog);
  };

  const onExport = () => {
    if (reasonFor('export') !== null || rights.running === 'export') return;
    machine.startExport();
  };

  const onContact = () => {
    void ports.account.openPrivacyContact().then((opened) => { if (alive.current) setNotice(opened ? null : { kind: 'mailNone' }); });
  };

  const held = (key: YouRKey, testID?: string) => {
    const b = R_BUDGETS[key];
    return <ReservedSlot kind="heldCopy" id={key} role={b.role} script={script} lines={b.lines} lines2x={b.lines2x} testID={testID ?? key} />;
  };

  const section = (key: YouNKey) => (
    <View style={{ marginTop: spacing['8'], marginBottom: spacing['3'] }}>
      <Text role="label" script={script} tone="secondary" testID={`${key}.heading`}>{t(key)}</Text>
    </View>
  );

  // ── Dialog: one window for the three confirms (P5 §0.4, RA-135: the open guard is the Dialog's own) ──
  const dialogKind = rights.dialog;
  const deleting = rights.running === 'delete';
  const dialogProps = (() => {
    if (dialogKind === 'withdraw') {
      return { title: s('you.withdraw.confirm.title'), body: [s('you.withdraw.confirm.body')], confirm: s('you.withdraw.confirm.action') };
    }
    const titleKey: YouRKey = dialogKind === 'ageConsent' ? 'you.ageConsent.confirm.title' : 'you.delete.confirm.title';
    if (rights.deleteFailed) return { title: s(titleKey), body: [s('you.delete.failed')], confirm: t('you.retry') };
    const body = (dialogKind === 'ageConsent' ? AGE_DIALOG_BODY : DELETE_DIALOG_BODY).map((k) => s(k));
    const action: YouRKey = dialogKind === 'ageConsent' ? 'you.ageConsent.confirm.action' : 'you.delete.confirm.action';
    return { title: s(titleKey), body, confirm: s(action) };
  })();

  return (
    <View style={styles.fill}>
      <TopBar variant="pushed" title={t('you.title')} back={{ label: t('shell.back'), onPress: () => ports.nav.back() }} script={script} topInset={ports.insets?.top} testID="you.topBar" />
      <ScreenFrame scroll insets={{ top: 0, bottom: ports.insets?.bottom ?? 0 }} testID="you.frame">
        {/* Identity */}
        <View style={[styles.row, { marginTop: spacing['7'], minHeight: tokens.base.row.min }]} testID="you.identity">
          {who.kind === 'pending' ? (
            pendingShown ? (
              <View style={styles.row} accessibilityLabel={t('you.identity.loading.a11y')} accessible>
                <Skeleton shape="disc" size={tokens.base.avatar.size} testID="you.identity.pendingDisc" />
                <View style={{ marginStart: spacing['5'] }}>
                  <Skeleton shape="bar" width={spacing['12'] * 2} height={spacing['4']} />
                  <View style={{ height: spacing['3'] }} />
                  <Skeleton shape="bar" width={spacing['12'] * 2 + spacing['9']} height={spacing['4']} />
                </View>
              </View>
            ) : null
          ) : who.kind === 'failed' ? (
            <View style={styles.flex}>
              <Text role="body" script={script} tone="secondary" testID="you.identity.error">{t('you.identity.error')}</Text>
              <Button variant="text" label={t('you.retry')} script={script} tier={tier} onPress={() => { void readIdentity(); }} testID="you.identity.retry" />
            </View>
          ) : (
            <>
              <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <Avatar letter={who.letter} label={t('you.title')} onPress={NOOP} script={script} tier={tier} testID="you.identity.avatar" />
              </View>
              <View style={[styles.flex, { marginStart: spacing['5'] }]}>
                {who.name !== null && <Text role="body" script={script} testID="you.identity.name">{who.name}</Text>}
                {who.email !== null && <Text role="legal" script="latin" tone="secondary" testID="you.identity.email">{`⁦${who.email}⁩`}</Text>}
                {who.kind === 'unreachable' && <Text role="legal" script={script} tone="secondary" testID="you.identity.unreachable">{t('you.needsReach')}</Text>}
              </View>
            </>
          )}
        </View>

        {/* Health data */}
        {section('you.section.health')}
        {health.status === 'withdrawing' ? (
          <ProgressText label={t('you.withdrawing')} script={script} tier={tier} align="start" testID="you.withdrawing" />
        ) : health.status === 'pending' ? null : health.status === 'unknown' ? (
          <Text role="body" script={script} testID="you.health.unknown">{t('you.health.unknown')}</Text>
        ) : (
          <View style={styles.row}>
            <StatusMark kind={health.status === 'on' ? 'done' : health.status === 'stale' ? 'notice' : 'off'} size="m" line={{ role: 'body', script }} />
            <View style={[styles.flex, { marginStart: spacing['3'] }]}>
              {held(`you.health.status.${health.status}`)}
              <View style={{ height: spacing['2'] }} />
              {held(`you.health.desc.${health.status}`)}
            </View>
          </View>
        )}
        {health.action !== null && (
          <View style={{ marginTop: spacing['5'] }}>
            <Button
              variant="secondary"
              script={script}
              tier={tier}
              busy={blocked}
              label={health.action === 'withdraw' ? s('you.withdraw.label') : health.action === 'turnOn' ? t('you.health.turnOn') : health.action === 'review' ? t('you.health.review') : t('you.retry')}
              onPress={onHealthAction}
              testID="you.health.action"
            />
            {health.action === 'withdraw' && !reachable && !blocked && (
              <Text role="legal" script={script} tone="secondary" testID="you.health.action.reason">{t('you.needsReach')}</Text>
            )}
          </View>
        )}
        {hcGranted && (
          <View style={{ marginTop: spacing['3'] }}>
            <Link label={t('you.manageAccess')} script={script} onPress={() => { void ports.integrations.healthConnect.openSettings(); }} testID="you.manageAccess" />
          </View>
        )}
        {ports.nav.previewConsent !== undefined && (
          <View style={{ marginTop: spacing['3'] }}>
            {/* TEST BUILD ONLY: its words come from the draft overlay (testBuildDraft.*.ts), never the catalogs. */}
            <Link label={copy.text('you.testBuild.previewConsent' as never)} script={script} onPress={ports.nav.previewConsent} testID="you.previewConsent" />
          </View>
        )}
        {rights.withdrawNotice !== null && (
          <View style={{ marginTop: spacing['5'] }} testID="you.withdraw.notice">
            {held(rights.withdrawNotice === 'done' ? 'you.withdraw.done' : 'you.withdraw.failed')}
            <Button
              variant="text"
              script={script}
              tier={tier}
              label={rights.withdrawNotice === 'done' ? t('shell.notice.dismiss') : t('you.retry')}
              onPress={() => {
                if (rights.withdrawNotice === 'done') machine.dismiss('withdraw');
                else { machine.dismiss('withdraw'); machine.open('withdraw'); }
              }}
              testID="you.withdraw.notice.action"
            />
          </View>
        )}

        {/* Your data: the rights group (RightsActionGroup is not in F10 yet: page-local rows over its spec) */}
        {section('you.section.yourData')}
        <RightsRow glyph="download" label="you.export.label" desc="you.export.desc" reason={reasonFor('export')} line={rights.running === 'export' ? 'you.export.preparing' : null} onPress={onExport} held={held} t={t} script={script} tier={tier} testID="you.rights.export" />
        <RightsRow glyph="mail" label="you.rights.label" desc="you.rights.desc" reason={null} line={null} onPress={onContact} held={held} t={t} script={script} tier={tier} testID="you.rights.contact" />
        <RightsRow glyph="document" label="you.ageConsent.label" desc="you.ageConsent.desc" reason={reasonFor('ageConsent')} line={null} onPress={() => openRight('ageConsent', 'ageConsent')} held={held} t={t} script={script} tier={tier} testID="you.rights.ageConsent" />
        <RightsRow glyph="erase" label="you.delete.label" desc="you.delete.desc" reason={reasonFor('delete')} line={null} onPress={() => openRight('delete', 'delete')} held={held} t={t} script={script} tier={tier} testID="you.rights.delete" />
        {rights.exportNotice !== null && (
          <View style={{ marginTop: spacing['3'] }}>
            <InlineNotice
              body={t(`you.export.${rights.exportNotice}`)}
              script={script}
              actions={rights.exportNotice === 'saved'
                ? [{ kind: 'button', label: t('shell.notice.dismiss'), onPress: () => machine.dismiss('export') }]
                : [{ kind: 'button', label: t('you.retry'), onPress: () => { machine.dismiss('export'); onExport(); } }]}
              testID="you.export.notice"
            />
          </View>
        )}
        {notice?.kind === 'mailNone' && (
          <View style={{ marginTop: spacing['3'] }}>
            <InlineNotice
              body={`${t('you.mail.none')} ⁦${ports.account.privacyContact}⁩`}
              script={script}
              selectable
              actions={[{ kind: 'button', label: t('shell.notice.dismiss'), onPress: () => setNotice(null) }]}
              testID="you.mail.none"
            />
          </View>
        )}

        {/* Settings */}
        {section('you.section.settings')}
        <Pressable
          testID="you.connections"
          onPress={() => ports.nav.openIntegrations()}
          accessibilityRole="button"
          accessibilityLabel={t('you.connections.label')}
          style={[styles.row, styles.centre, { minHeight: tokens.base.row.twoLine }]}
        >
          <View style={styles.flex}>
            <Text role="body" script={script}>{t('you.connections.label')}</Text>
            {summary !== null && (
              <Text role="body" script={summary.kind === 'list' ? 'latin' : script} tone="secondary" testID="you.connections.summary">
                {summary.kind === 'list' ? t('you.connections.list', { names: summary.names }) : t(summary.kind === 'none' ? 'you.connections.none' : 'you.connections.unavailable')}
              </Text>
            )}
          </View>
          <Icon name="chevron" size="s" tone="secondary" />
        </Pressable>
        <Toggle
          value={livingBackground}
          onChange={(next) => { void ports.preferences.setLivingBackground(next); }}
          label={t('you.livingBackground.label')}
          script={script}
          tier={tier}
          testID="you.livingBackground"
        />
        {held('you.livingBackground.disclosure')}

        {/* About */}
        {section('you.section.about')}
        <ListRow label={t('you.about.label')} script={script} trailing={<Icon name="chevron" size="s" tone="secondary" />} onPress={() => ports.nav.openAbout()} accessibilityRole="button" testID="you.about" />
        <Link label={PRIVACY_POLICY_LABEL} script={script} onPress={() => ports.account.openLegalDoc('privacy')} testID="you.privacyPolicy" />

        {/* End */}
        <View style={{ marginTop: spacing['8'], marginBottom: spacing['7'] }}>
          {rights.loggingOut && <Text role="body" script={script} tone="secondary" testID="you.logout.reason">{t('you.busy.reason')}</Text>}
          <Button variant="secondary" label={t('you.logout')} script={script} tier={tier} busy={rights.loggingOut} onPress={() => { void machine.logout(); }} testID="you.logout" />
        </View>
      </ScreenFrame>

      <Dialog
        visible={dialogKind !== null}
        title={dialogProps.title}
        body={dialogProps.body}
        confirm={{ label: dialogProps.confirm, onPress: () => machine.confirm() }}
        dismiss={{ label: t('common.cancel'), onPress: () => machine.cancel() }}
        destructive={dialogKind !== 'withdraw'}
        busy={deleting ? t('you.deleting') : undefined}
        script={script}
        tier={tier}
        topInset={ports.insets?.top}
        bottomInset={ports.insets?.bottom}
        testID="you.dialog"
      />
    </View>
  );
}

const NOOP = () => {};

interface RightsRowProps {
  readonly glyph: IconName;
  readonly label: YouRKey;
  readonly desc: YouRKey;
  /** Why it cannot be pressed now (`you.busy.reason`, `you.needsReach`): said under the row; presses ignored, nothing greyed (R9). */
  readonly reason: YouNKey | null;
  /** A progress line in place of the description (`you.export.preparing`). */
  readonly line: YouNKey | null;
  readonly onPress: () => void;
  readonly held: (key: YouRKey, testID?: string) => React.ReactNode;
  readonly t: (key: YouNKey) => string;
  readonly script: TextScript;
  readonly tier: ReturnType<typeof useMotionPolicy>;
  readonly testID: string;
}

/** One row of the rights group (P9 §2 "Your data"): a glyph, the held label and description, at least row.twoLine tall. */
function RightsRow({ glyph, label, desc, reason, line, onPress, held, t, script, tier, testID }: RightsRowProps) {
  const tokens = useTokens();
  const { spacing } = tokens.base;
  return (
    <Pressable
      testID={testID}
      onPress={() => { if (reason === null) onPress(); }}
      accessibilityRole="button"
      accessibilityHint={reason === null ? undefined : t(reason)}
      style={[styles.row, { minHeight: tokens.base.row.twoLine, paddingVertical: spacing['3'] }]}
    >
      <View style={{ width: spacing['9'], alignItems: 'center' }}>
        <Icon name={glyph} size="m" tone="primary" />
      </View>
      <View style={[styles.flex, { marginStart: spacing['3'] }]}>
        {held(label, `${testID}.label`)}
        {line === null ? held(desc, `${testID}.desc`) : <ProgressText label={t(line)} script={script} tier={tier} align="start" testID={`${testID}.progress`} />}
        {reason !== null && <Text role="legal" script={script} tone="secondary" testID={`${testID}.reason`}>{t(reason)}</Text>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', alignSelf: 'stretch' },
  centre: { alignItems: 'center' },
});
