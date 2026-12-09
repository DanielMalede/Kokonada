// P11 · Sign-in (B1 P11 spec S.1, S.2, M, X; charter §1, §3, §4, §7). One official Google button, the first layer read
// above it, and the person's own tick on the terms.
//
//   · Reached only after a pass in this process (P1). Every outcome comes from the SignInPort; this page never reads its
//     `stage` or a `message` (signInModel.ts): a Google-stage end has already left for P1's age route (item 94).
//   · Busy is the port's latch; the words come after 400 ms (ProgressText), and busy ends only on the typed outcome.
//   · The wait is the port's waitUntil(), never page state (RA-170): it holds across an unmount.
//   · The tick is page memory, never pre-ticked, gone on unmount; the reader opens over this page, so it is kept.
//   · Back, while this screen is focused, dispatches P1's PRE_SIGNIN_EXIT{cause:'back'} and lets the default run (§7).
//   · R keys render held (ReservedSlot at their budget) until the held branch fills them; no regulated text here.
//   · No haptic, no openURL (P11-R2-5): the contact is selectable text inside `who`, held today. The address is drawn as
//     one unbreakable unit (an inline view), so it never breaks at ".com" (screen 156).
//   · The terms box needs its statement: with no label resolved there is no box at all and no way to start (a box with no
//     words beside it accepts nothing). The box sits in a column cell: as the child of a row its flex:1 label took a
//     content-sized width of 0 and wrapped letter by letter into a 1600 px column (E2E #88).
//   · The Well (the Google button) and the status are the frame's fixed footer: a notice grows upward and the button stays
//     where it is (screen 009). The terms link joins when its label is bound (the test build's overlay); with no bundled
//     document it opens a sheet marked DRAFT, never prose.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { BackHandler, StyleSheet, Text as NativeText, View } from 'react-native';
import type { AgePort, ShellLinksPort } from '../../app/ports/shell.ts';
import type { SignInPort } from '../../app/ports/signIn.ts';
import {
  AiDisclosure,
  AppleSignInSlot,
  Checkbox,
  GoogleSignInButton,
  Heading,
  LegalLinks,
  ProgressText,
  ReservedSlot,
  ScreenFrame,
  Text,
  VoiceText,
  Announcer,
  type FrameInsets,
  type GoogleSignInImages,
  type TypeRole,
} from '../../design/v2/components';
import { BrandMark } from '../../design/v2/components/BrandMark/BrandMark.tsx';
import { Button } from '../../design/v2/components/Button/Button.tsx';
import { Sheet } from '../../design/v2/components/Sheet/Sheet.tsx';
import { textStyle } from '../../design/v2/components/Text/Text.tsx';
import { InlineNotice } from '../../design/v2/components/InlineNotice';
import { Well } from '../../design/v2/components/Well';
import { useCopy } from '../../design/v2/copy/useCopy.ts';
import type { MotionPorts } from '../../design/v2/motion/ports.ts';
import { useMotionPolicy, type MotionTier } from '../../design/v2/motion/useMotionPolicy.ts';
import { SystemInsetsContext } from '../../design/v2/insets/systemInsets.ts';
import { useTokens } from '../../design/v2/tokens/useTokens.ts';
import { PRIVACY_POLICY_LABEL } from '../../legal/legalLinks.ts';
import { useScreenFocus } from '../P1/navigation/useScreenFocus.ts';
import { P11_HELD_LINES, type P11_COPY } from './copy/keys.ts';
import { canStart, catalogLanguage, isWaitNotice, noticeFor, scriptFor, splitContacts, wellView, type Notice } from './signInModel.ts';

/** The lab's marker on a held slot (drawn only in the lab; never a catalog's words). */
const HELD_TAG = 'RESERVED · not final';

const monotonic = (): number => globalThis.performance.now();

export interface SignInPageProps {
  readonly signIn: SignInPort;
  /** ShellPorts.links.openLegalDoc: P1's in-app reader (items 88 and 89). */
  readonly openLegalDoc: ShellLinksPort['openLegalDoc'];
  /** ShellPorts.links.resolveLegalDoc: whether the terms document is bundled (absent: treated as not bundled). */
  readonly resolveLegalDoc?: ShellLinksPort['resolveLegalDoc'];
  /** ShellPorts.age.exit: PRE_SIGNIN_EXIT before the default back handler (item 81). */
  readonly exit: AgePort['exit'];
  /** Google's pre-approved images, one per face. */
  readonly googleImages: GoogleSignInImages;
  readonly tier: MotionTier;
  readonly insets: FrameInsets;
  /** This screen is focused: the back listener acts only then (P1 §7). */
  readonly focused: boolean;
  /** The monotonic clock the port's waitUntil() is on. */
  readonly now?: () => number;
}

type Copy = ReturnType<typeof useCopy<typeof P11_COPY>>;

export function SignInPage({ signIn, openLegalDoc, resolveLegalDoc, exit, googleImages, tier, insets, focused, now = monotonic }: SignInPageProps) {
  const tokens = useTokens();
  const copy: Copy = useCopy<typeof P11_COPY>();
  const language = catalogLanguage(copy.locale);
  const script = scriptFor(language);
  const s = tokens.base.spacing;

  const subscribe = useCallback((onChange: () => void) => signIn.subscribe(onChange), [signIn]);
  const busy = useSyncExternalStore(subscribe, () => signIn.busy());
  const waitUntil = useSyncExternalStore(subscribe, () => signIn.waitUntil());
  const [, setTick] = useState(0);
  const waitHeld = waitUntil !== null && waitUntil > now();

  const [ticked, setTicked] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [waitOver, setWaitOver] = useState(false);
  const [termsDraftOpen, setTermsDraftOpen] = useState(false);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Re-read the port when the wait's deadline passes (a timer only wakes the page; the port decides).
  useEffect(() => {
    if (waitUntil === null || !waitHeld) return;
    const handle = setTimeout(() => setTick((t) => t + 1), Math.max(0, waitUntil - now()) + 1);
    return () => clearTimeout(handle);
  }, [waitUntil, waitHeld, now]);

  // wait.over: the rate-limit notice leaves and "You can try again." is said once.
  const wasHeld = useRef(waitHeld);
  useEffect(() => {
    if (wasHeld.current && !waitHeld) {
      setNotice((n) => (isWaitNotice(n) ? null : n));
      setWaitOver(true);
    }
    wasHeld.current = waitHeld;
  }, [waitHeld]);

  // Back on signIn (§7): the exit first, then the default handler (never prevented). Only while focused.
  useEffect(() => {
    if (!focused) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      exit('back');
      return false;
    });
    return () => sub.remove();
  }, [focused, exit]);

  const onPress = () => {
    const held = (() => {
      const until = signIn.waitUntil();
      return until !== null && until > now();
    })();
    if (!canStart({ ticked, busy: signIn.busy(), waitHeld: held })) return;
    setNotice(null);
    setWaitOver(false);
    signIn.start({ language }).then(
      (outcome) => {
        if (!mounted.current) return;
        const next = noticeFor(outcome);
        if (next !== 'keep') setNotice(next);
      },
      () => {
        if (mounted.current) setNotice({ key: 'signIn.error.generic' });
      },
    );
  };

  const view = wellView({ ticked, waitHeld });
  const noticeText = notice === null ? null : copy.text(notice.key, notice.args);
  const announcement = noticeText ?? (waitOver ? copy.text('signIn.wait.over') : null);

  const held = (key: keyof typeof P11_HELD_LINES, role: TypeRole, voice = false) => {
    const r = copy.resolve(key);
    if (r.kind === 'text') {
      if (voice) {
        return (
          <VoiceText script={script} size="m" align="center" testID={`p11.${key}`}>
            {r.text}
          </VoiceText>
        );
      }
      if (key === 'signIn.notice.firstLayer.who') {
        const style = textStyle(tokens, role, script, 'secondary');
        return (
          <NativeText selectable selectionColor={tokens.color.selection.hex} style={style} testID={`p11.${key}`}>
            {splitContacts(r.text).map((part, i) =>
              part.contact ? (
                <View key={i} testID="p11.who.contact">
                  <NativeText selectable selectionColor={tokens.color.selection.hex} style={style}>
                    {part.text}
                  </NativeText>
                </View>
              ) : (
                part.text
              ),
            )}
          </NativeText>
        );
      }
      return (
        <Text role={role} script={script} tone="secondary" testID={`p11.${key}`}>
          {r.text}
        </Text>
      );
    }
    const [lines, lines2x] = P11_HELD_LINES[key][script];
    return <ReservedSlot kind="heldCopy" id={key} role={role} script={script} lines={lines} lines2x={lines2x} tag={HELD_TAG} />;
  };

  // Words the test build's overlay may add beyond this page's spec: asked defensively (a strict port throws on a key it
  // does not declare; a held or absent one is null), so a build with no overlay shows none of them.
  const optionalText = (key: string): string | null => {
    try {
      const r = (copy as { resolve(k: never): ReturnType<Copy['resolve']> }).resolve(key as never);
      return r.kind === 'text' ? r.text : null;
    } catch {
      return null;
    }
  };

  const termsLabel = copy.resolve('signIn.terms.label');
  const readerHint = copy.resolve('legal.reader.hint');
  const termsLinkLabel = optionalText('about.terms.label');
  const termsDraftTitle = optionalText('signIn.terms.draft.title');
  const termsDraftClose = optionalText('legal.reader.close');
  const labelled = termsLabel.kind === 'text';
  const onOpenDoc = (doc: 'privacy' | 'terms') => {
    // The terms document is not bundled and the build words a placeholder: show it here, not an empty reader.
    if (doc === 'terms' && termsDraftTitle !== null && (resolveLegalDoc?.('terms', language) ?? null) === null) {
      setTermsDraftOpen(true);
      return;
    }
    openLegalDoc(doc);
  };
  const legalItems = (
    termsLinkLabel === null
      ? [{ doc: 'privacy' as const, label: PRIVACY_POLICY_LABEL }]
      : [
          { doc: 'privacy' as const, label: PRIVACY_POLICY_LABEL },
          { doc: 'terms' as const, label: termsLinkLabel },
        ]
  ) as React.ComponentProps<typeof LegalLinks>['items'];
  const aiCopy = useMemo(
    () => (key: 'legal.aiDisclosure.short') => {
      const r = copy.resolve(key);
      return r.kind === 'text' ? r.text : null;
    },
    [copy],
  );

  const status =
    busy || noticeText !== null ? (
      <View testID="p11.stop.status" collapsable={false} style={[styles.stretch, { marginBottom: s['5'] }]}>
        {busy ? (
          <ProgressText label={copy.text('signIn.busy')} script={script} tier={tier} align="start" testID="p11.busy" />
        ) : (
          <InlineNotice body={noticeText as string} script={script} testID="p11.notice" />
        )}
      </View>
    ) : null;

  const footer = (
    <View style={{ paddingTop: s['3'] }}>
      {status}
      <View testID="p11.stop.googleSignIn" collapsable={false} style={styles.stretch}>
        <Well
          actionShown={view === 'button'}
          hint={copy.text(view === 'waitHint' ? 'signIn.wait.hint' : 'signIn.terms.hint')}
          script={script}
          tier={tier}
          host="button"
          hintAlign="start"
        >
          <View style={styles.googleCell}>
            <GoogleSignInButton images={googleImages} label={copy.text('signIn.google.a11y')} onPress={onPress} busy={busy} testID="p11.google" />
          </View>
        </Well>
      </View>
      <AppleSignInSlot />
    </View>
  );

  return (
    <ScreenFrame scroll insets={insets} footer={footer} testID="p11">
      <View style={styles.body}>
        <View testID="p11.identity" style={[styles.identity, { marginBottom: s['8'] }]}>
          <BrandMark />
          <View style={{ height: s['7'] }} />
          <Heading level="display" align="center" script="latin" testID="p11.wordmark">
            {`⁨${copy.text('brand.wordmark')}⁩`}
          </Heading>
          <View style={[styles.stretch, { marginTop: s['4'] }]}>{held('signIn.tagline', 'title', true)}</View>
        </View>

        <View style={styles.bottom}>
          <View style={{ rowGap: s['3'] }}>
            {held('signIn.notice.firstLayer.who', 'legal')}
            {held('signIn.notice.firstLayer.recipients', 'legal')}
            <AiDisclosure copy={aiCopy} script={script} labTag={HELD_TAG} testID="p11.ai" />
            {held('signIn.notice.firstLayer.choice', 'legal')}
          </View>
          <View style={{ marginTop: s['3'] }}>{held('signIn.parental', 'legal')}</View>

          <View testID="p11.stop.legalLinks.privacy" collapsable={false} style={[styles.stretch, { marginTop: s['3'] }]}>
            <LegalLinks
              items={legalItems}
              onOpen={onOpenDoc}
              hint={readerHint.kind === 'text' ? readerHint.text : ''}
              script={script}
              testID="p11.legalLinks"
            />
          </View>

          <View testID="p11.stop.termsBox" collapsable={false} style={[styles.stretch, { marginTop: s['5'], marginBottom: s['5'] }]}>
            {labelled ? (
              <Checkbox checked={ticked} onChange={setTicked} label={termsLabel.text} script={script} tier={tier} busy={busy} testID="p11.termsBox" />
            ) : (
              // No statement, no box: the held slot stands where it will be, and the Well's hint says why there is no button.
              held('signIn.terms.label', 'body')
            )}
          </View>
          <Announcer message={busy ? null : announcement} />
        </View>
      </View>
      {termsDraftTitle !== null && (
        <Sheet visible={termsDraftOpen} onClose={() => setTermsDraftOpen(false)} tier={tier} topInset={insets.top} bottomInset={insets.bottom} testID="p11.termsDraft">
          <View style={{ padding: s['5'], rowGap: s['5'] }}>
            <Heading level="title" script={script} testID="p11.termsDraft.title">
              {termsDraftTitle}
            </Heading>
            {termsDraftClose !== null && (
              <Button label={termsDraftClose} variant="secondary" script={script} tier={tier} onPress={() => setTermsDraftOpen(false)} testID="p11.termsDraft.close" />
            )}
          </View>
        </Sheet>
      )}
    </ScreenFrame>
  );
}

// ── The route's component: the ports from the composition root, the screen's focus and insets from P1's layout ──

/** What P1's AppRoot provides above the signIn route (the integrator wires the real adapters). */
export interface P11Ports {
  readonly signIn: SignInPort;
  readonly links: Pick<ShellLinksPort, 'openLegalDoc'> & Partial<Pick<ShellLinksPort, 'resolveLegalDoc'>>;
  readonly age: Pick<AgePort, 'exit'>;
  readonly motion: MotionPorts;
}

export const P11PortsContext = createContext<P11Ports | null>(null);

/** Google's pre-approved images (assets/brand/google/README.md), unmodified: Light on the light face, Dark on the dark. */
const GOOGLE_IMAGES: GoogleSignInImages = {
  light: require('../../../assets/brand/google/google_signin_pill_light.png'),
  dark: require('../../../assets/brand/google/google_signin_pill_dark.png'),
};

const NO_INSETS: FrameInsets = { top: 0, bottom: 0 };

export function SignInRoute() {
  const ports = useContext(P11PortsContext);
  if (ports === null) throw new Error('P11.signIn needs a P11PortsContext provider above it (the composition root)');
  const tier = useMotionPolicy(ports.motion);
  const focused = useScreenFocus();
  const system = useContext(SystemInsetsContext);
  const insets = system === null ? NO_INSETS : { top: system.top, bottom: system.bottom, keyboard: system.keyboard };
  return (
    <SignInPage
      signIn={ports.signIn}
      openLegalDoc={ports.links.openLegalDoc}
      {...(ports.links.resolveLegalDoc ? { resolveLegalDoc: ports.links.resolveLegalDoc } : {})}
      exit={ports.age.exit}
      googleImages={GOOGLE_IMAGES}
      tier={tier}
      insets={insets}
      focused={focused}
    />
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, justifyContent: 'space-between' },
  identity: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  bottom: { alignSelf: 'stretch' },
  stretch: { alignSelf: 'stretch' },
  googleCell: { alignItems: 'center' },
});
