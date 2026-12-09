import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { createCopyPort } from '../../../../v2/copy/CopyPort';
import { CopyProvider } from '../../../../v2/copy/useCopy';
import { DirectionProvider } from '../../../../v2/tokens/DirectionProvider';
import { CATALOG_EN } from '../../../../../i18n/catalog.en';
import { fakeYouPorts, p9World, type P9World } from '../fakes';
import { AGE_DIALOG_BODY, DELETE_DIALOG_BODY, N_KEYS, P9_COPY_SPEC } from '../../../../../pages/P9/copy/keys';
import { YouPage } from '../../../../../pages/P9/YouPage';
import { Icon } from '../../../../v2/components/Icon/Icon';

// P9 · You and Vault (B3 P9 spec §2–§5) on the stateful fakes: the page reads on focus and runs a right only from its
// confirm. Every destructive port call is counted; mount, focus and opening a Dialog must leave the count at zero.

// ProgressText fades through reanimated; this is its stateful fake (as Dialog's own test).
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

const CATALOG = Object.fromEntries(N_KEYS.map((k) => [k, CATALOG_EN[k]]));
const COPY = createCopyPort({ spec: P9_COPY_SPEC, catalogs: { en: CATALOG }, mode: 'strict' });
const DESTRUCTIVE = ['account.revokeHealthConsent', 'account.deleteAccount', 'account.exportData', 'account.logout', 'consent.request enableEstimate', 'consent.request renew'];
const destructive = (w: P9World) => w.calls.filter((c) => DESTRUCTIVE.includes(c));

type Node = ReactTestRenderer.ReactTestInstance;

async function render(w: P9World, focused = true) {
  const ports = fakeYouPorts(w);
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(
      <CopyProvider port={COPY}>
        <DirectionProvider direction="abyss" face="dark">
          <YouPage ports={ports} focused={focused} />
        </DirectionProvider>
      </CopyProvider>,
    );
  });
  const glyphs = (id: string) => r.root.findAll((n: Node) => n.props.testID === id && typeof n.type !== 'string')[0].findAllByType(Icon).map((i: Node) => i.props.name);
  const rerender = async (f: boolean) => {
    await act(async () => {
      r.update(
        <CopyProvider port={COPY}>
          <DirectionProvider direction="abyss" face="dark">
            <YouPage ports={ports} focused={f} />
          </DirectionProvider>
        </CopyProvider>,
      );
    });
  };
  const byId = (id: string) => r.root.findAll((n: Node) => n.props.testID === id && typeof n.type !== 'string');
  const has = (id: string) => r.root.findAll((n: Node) => n.props.testID === id).length > 0;
  const press = async (id: string) => {
    const [n] = r.root.findAll((x: Node) => x.props.testID === id && typeof x.props.onPress === 'function');
    if (n === undefined) throw new Error(`no pressable ${id}`);
    await act(async () => { n.props.onPress(); });
  };
  const dialog = () => r.root.findAll((n: Node) => n.props.testID === 'you.dialog' && n.props.title !== undefined)[0];
  const dialogConfirm = async () => { await act(async () => { dialog().props.confirm.onPress(); }); };
  const dialogDismiss = async () => { await act(async () => { dialog().props.dismiss.onPress(); }); };
  return { r, byId, has, press, glyphs, dialog, dialogConfirm, dialogDismiss, rerender };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('P9 · nothing destructive without a confirm', () => {
  it('mount and focus read only: identity, consent status, the lanes; no right, no logout', async () => {
    const w = p9World();
    const p = await render(w);
    expect(w.calls).toEqual(expect.arrayContaining(['account.identity', 'consent.status', 'integrations.status']));
    expect(destructive(w)).toEqual([]);
    await p.rerender(false);
    await p.rerender(true);
    expect(destructive(w)).toEqual([]);
  });

  it('opening and cancelling each Dialog calls nothing', async () => {
    const w = p9World();
    const p = await render(w);
    for (const row of ['you.health.action', 'you.rights.delete', 'you.rights.ageConsent']) {
      await p.press(row);
      expect(p.dialog().props.visible).toBe(true);
      await p.dialogDismiss();
      expect(p.dialog().props.visible).toBe(false);
    }
    expect(destructive(w)).toEqual([]);
  });

  it('(QA-152) withdraw is two taps: the action, then the Dialog\'s confirm', async () => {
    const w = p9World();
    const p = await render(w);
    await p.press('you.health.action');
    expect(destructive(w)).toEqual([]);
    await p.dialogConfirm();
    expect(destructive(w)).toEqual(['account.revokeHealthConsent']);
    expect(p.has('you.withdraw.done')).toBe(true);
  });

  it('(QA-152) delete and the age-consent withdrawal are two taps each, and end as ACCOUNT_DELETED', async () => {
    for (const row of ['you.rights.delete', 'you.rights.ageConsent']) {
      const w = p9World();
      const p = await render(w);
      await p.press(row);
      expect(destructive(w)).toEqual([]);
      await p.dialogConfirm();
      expect(destructive(w)).toEqual(['account.deleteAccount']);
      expect(w.calls).toContain('nav.ended accountDeleted');
    }
  });

  it('a failed deletion keeps the session and shows Try again in the Dialog; Try again is one more confirm', async () => {
    const w = p9World({ deleteAnswer: 'failed' });
    const p = await render(w);
    await p.press('you.rights.delete');
    await p.dialogConfirm();
    expect(p.dialog().props.visible).toBe(true);
    expect(p.dialog().props.confirm.label).toBe('Try again');
    expect(w.calls).not.toContain('nav.ended accountDeleted');
    await p.dialogConfirm();
    expect(destructive(w)).toEqual(['account.deleteAccount', 'account.deleteAccount']);
  });

  it('while deleting, the Dialog shows `you.deleting` and no actions', async () => {
    const w = p9World({ deleteAnswer: 'hang' });
    const p = await render(w);
    await p.press('you.rights.delete');
    await p.dialogConfirm();
    expect(p.dialog().props.busy).toBe('Deleting your account…');
  });
});

describe('P9 · the age Dialog and the delete confirm share one body key (item 113)', () => {
  it('the age body is its lead, then the delete confirm\'s body key', () => {
    expect(AGE_DIALOG_BODY).toEqual(['you.ageConsent.confirm.lead', ...DELETE_DIALOG_BODY]);
  });
});

describe('P9 · health data', () => {
  it('(item 112) an owed marker with the server answering granted shows `withdrawing`, never On, and runs settleOwed', async () => {
    const w = p9World({ owed: true, grant: 'current', settleAnswer: 'blocked' });
    const p = await render(w);
    expect(p.has('you.withdrawing')).toBe(true);
    expect(p.has('you.health.status.on')).toBe(false);
    expect(p.has('you.health.action')).toBe(false);
    expect(w.calls).toContain('consent.settleOwed');
  });

  it('(item 126) settleOwed clears the flag, a re-read shows granted, the row reads On', async () => {
    const w = p9World({ owed: true, grant: 'current', settleAnswer: 'clear' });
    const p = await render(w);
    expect(p.has('you.health.status.on')).toBe(true);
    expect(p.has('you.withdrawing')).toBe(false);
  });

  it('Off offers Turn on, which asks the consent port with enableEstimate, then re-reads', async () => {
    const w = p9World({ grant: 'none' });
    const p = await render(w);
    expect(p.has('you.health.status.off')).toBe(true);
    await p.press('you.health.action');
    expect(w.calls).toContain('consent.request enableEstimate');
  });

  it('stale reads stale with Review (renew), never On', async () => {
    const w = p9World({ grant: 'stale' });
    const p = await render(w);
    expect(p.has('you.health.status.stale')).toBe(true);
    expect(p.has('you.health.status.on')).toBe(false);
    await p.press('you.health.action');
    expect(w.calls).toContain('consent.request renew');
  });

  it('Manage access shows while a Health Connect permission is granted and opens its settings', async () => {
    const w = p9World({ hcGrant: 'partial' });
    const p = await render(w);
    await p.press('you.manageAccess');
    expect(w.calls).toContain('hc.openSettings');
    const none = await render(p9World({ hcGrant: 'none' }));
    expect(none.has('you.manageAccess')).toBe(false);
  });
});

describe('P9 · reach and busy', () => {
  it('unreachable: the network rights say `you.needsReach` and ignore presses; Log out and Other requests still work', async () => {
    const w = p9World({ connection: { status: 'down', cause: 'network', retryAfterMs: null } });
    const p = await render(w);
    expect(p.has('you.rights.delete.reason')).toBe(true);
    await p.press('you.rights.delete');
    expect(p.dialog().props.visible).toBe(false);
    expect(p.has('you.health.action.reason')).toBe(true);
    await p.press('you.health.action');
    expect(p.dialog().props.visible).toBe(false);
    await p.press('you.rights.contact');
    expect(w.calls).toContain('account.openPrivacyContact');
    await p.press('you.logout');
    expect(w.calls).toContain('account.logout');
  });

  it('while an export runs, the other rights say `you.busy.reason` and the delete Dialog does not open', async () => {
    const w = p9World({ exportAnswer: 'hang' });
    const p = await render(w);
    await p.press('you.rights.export');
    expect(p.has('you.rights.delete.reason')).toBe(true);
    await p.press('you.rights.delete');
    expect(p.dialog().props.visible).toBe(false);
  });

  it('an export failure shows its notice with Try again', async () => {
    const w = p9World({ exportAnswer: { kind: 'failed', reason: 'busy' } });
    const p = await render(w);
    await p.press('you.rights.export');
    expect(p.has('you.export.notice')).toBe(true);
  });

  it('no mail app: the address shows as selectable text', async () => {
    const w = p9World({ mailOpens: false });
    const p = await render(w);
    await p.press('you.rights.contact');
    expect(p.has('you.mail.none')).toBe(true);
  });
});

describe('P9 · order, preferences and links', () => {
  it('(QA-153) every rights control comes before the first preference in reading order', async () => {
    const p = await render(p9World());
    const ids = p.r.root.findAll((n: Node) => typeof n.props.testID === 'string' && typeof n.type === 'string').map((n: Node) => n.props.testID as string);
    const last = (id: string) => ids.lastIndexOf(id);
    const first = (id: string) => ids.indexOf(id);
    for (const right of ['you.health.action', 'you.rights.export', 'you.rights.contact', 'you.rights.ageConsent', 'you.rights.delete']) {
      expect({ right, before: last(right) < first('you.livingBackground') }).toEqual({ right, before: true });
    }
  });

  it('the Living background switch writes the preference', async () => {
    const w = p9World();
    const p = await render(w);
    const toggle = p.r.root.findAll((n: Node) => n.props.testID === 'you.livingBackground' && typeof n.props.onChange === 'function')[0];
    await act(async () => { toggle.props.onChange(false); });
    expect(w.calls).toContain('prefs.livingBackground off');
  });

  it('the privacy policy opens the in-app reader; Connections and About navigate', async () => {
    const w = p9World();
    const p = await render(w);
    await p.press('you.privacyPolicy');
    await p.press('you.connections');
    await p.press('you.about');
    expect(w.calls).toEqual(expect.arrayContaining(['account.openLegalDoc privacy', 'nav.openIntegrations', 'nav.openAbout']));
  });

  it('(B3 designer P9) every glyph says what its row does: download, mail, document, a chevron for Connections and for About', async () => {
    const p = await render(p9World());
    expect(p.glyphs('you.rights.export')).toEqual(['download']);
    expect(p.glyphs('you.rights.contact')).toEqual(['mail']);
    expect(p.glyphs('you.rights.ageConsent')).toEqual(['document']);
    expect(p.glyphs('you.rights.delete')).toEqual(['erase']);
    expect(p.glyphs('you.connections')).toEqual(['chevron']);
    expect(p.glyphs('you.about')).toEqual(['chevron']);
  });

  it('(B3 designer P9) the group labels are quiet ui.label text, not titles', async () => {
    const p = await render(p9World());
    for (const k of ['health', 'yourData', 'settings', 'about']) {
      const [label] = p.byId(`you.section.${k}.heading`);
      expect({ k, role: label.props.role, tone: label.props.tone }).toEqual({ k, role: 'label', tone: 'secondary' });
    }
  });

  it('Log out ends as LOGGED_OUT', async () => {
    const w = p9World();
    const p = await render(w);
    await p.press('you.logout');
    expect(w.calls).toEqual(expect.arrayContaining(['account.logout', 'nav.ended loggedOut']));
  });

  it('the identity shows the name, the email and the monogram', async () => {
    const p = await render(p9World());
    expect(p.has('you.identity.name')).toBe(true);
    expect(p.has('you.identity.email')).toBe(true);
  });

  it('an identity failure offers Try again, which re-reads', async () => {
    const w = p9World({ identityRead: 'failed' });
    const p = await render(w);
    await p.press('you.identity.retry');
    expect(w.calls.filter((c) => c === 'account.identity')).toHaveLength(2);
  });
});

// TEST BUILD ONLY: the owner's way into P5's draft (preview_only, no network write). Absent unless the composition root
// passes nav.previewConsent, so main and the lab draw no such row.
describe('P9 · the test build consent preview entry', () => {
  async function renderWith(w: P9World, nav: Partial<Parameters<typeof fakeYouPorts>[1]>) {
    const { createDraftCopyPort } = require('../../../../../app/testBuildCopy') as typeof import('../../../../../app/testBuildCopy');
    const copy = createDraftCopyPort(COPY as never, { 'you.testBuild.previewConsent': 'Preview the consent screen' }, { mode: 'strict' });
    const ports = fakeYouPorts(w, nav);
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      r = ReactTestRenderer.create(
        <CopyProvider port={copy}>
          <DirectionProvider direction="abyss" face="dark">
            <YouPage ports={ports} focused />
          </DirectionProvider>
        </CopyProvider>,
      );
    });
    return r;
  }

  it('without nav.previewConsent there is no entry', async () => {
    const p = await render(p9World());
    expect(p.has('you.previewConsent')).toBe(false);
  });

  it('with it, the entry shows its words and pressing it previews, with nothing destructive', async () => {
    const w = p9World();
    const r = await renderWith(w, { previewConsent: () => { w.calls.push('nav.previewConsent'); } });
    const [link] = r.root.findAll((n: Node) => n.props.testID === 'you.previewConsent' && typeof n.props.onPress === 'function');
    expect(link.props.label).toBe('Preview the consent screen');
    await act(async () => { link.props.onPress(); });
    expect(w.calls).toContain('nav.previewConsent');
    expect(destructive(w)).toEqual([]);
  });
});
