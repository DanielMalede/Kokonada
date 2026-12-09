import React from 'react';
import { act } from 'react-test-renderer';
import { createAboutPortFake } from '../../../app/adapters/aboutAdapter';
import { PRIVACY_POLICY_LABEL } from '../../../legal/legalLinks';
import { AboutPage } from '../AboutPage';
import { fakeNavigation, mountP14 } from './__fixtures__/harness';

// B3 P14 spec §2, §3, §5 and charter §3, §4, §8: the about page over its port. Every R key is held in this tree, so
// each renders as a heldCopy ReservedSlot at its budget and no regulated word is ever typed; the contact address and
// the version are not copy and always show; a failed mail open shows the address as selectable text (RA-121); the
// licence list is a pushed route; legal text is never capped (DSN-037).

const FSI = '⁨';
const PDI = '⁩';
const flush = () => act(async () => {});

describe('AboutPage', () => {
  it('draws the title, the version line from the native version, and no build ID while the build carries no commit', () => {
    const view = mountP14(<AboutPage navigation={fakeNavigation()} />);
    const texts = view.texts();
    expect(texts).toContain('About Kokonada');
    expect(texts).toContain(`Version ${FSI}1.0${PDI} (${FSI}1${PDI})`);
    expect(texts.some((t) => t.startsWith('Build ID'))).toBe(false);
    // about.version.a11y needs the commit; without one the line reads as it shows
    expect(view.byId('about.version').props.accessibilityLabel).toBe(`Version ${FSI}1.0${PDI} (${FSI}1${PDI})`);
    view.unmount();
  });

  it('draws the build ID once the build carries a commit, LTR-isolated, and the a11y line names it', () => {
    const port = createAboutPortFake({ version: { name: '1.2', code: 7, commit: 'abc1234' } });
    const view = mountP14(<AboutPage navigation={fakeNavigation()} />, { port });
    expect(view.texts()).toContain(`Build ID ${FSI}abc1234${PDI}`);
    expect(view.byId('about.version').props.accessibilityLabel).toBe(`Version ${FSI}1.2${PDI}, build ${FSI}7${PDI}, build ID ${FSI}abc1234${PDI}`);
    view.unmount();
  });

  it('draws the injected mark at brand.mark.page (80), hidden from TalkBack; without one, the wordmark alone', () => {
    const sizes: number[] = [];
    const Mark = ({ size }: { readonly size: number }) => {
      sizes.push(size);
      return null;
    };
    const view = mountP14(<AboutPage navigation={fakeNavigation()} />, { Mark });
    expect(sizes[0]).toBe(80);
    expect(view.byId('about.mark').props.importantForAccessibility).toBe('no-hide-descendants');
    // with the mark there is no second "Kokonada" title under it
    expect(view.allById('about.wordmark')).toHaveLength(0);
    view.unmount();
    const bare = mountP14(<AboutPage navigation={fakeNavigation()} />);
    expect(bare.allById('about.mark')).toHaveLength(0);
    expect(bare.texts()).toContain('Kokonada');
    bare.unmount();
  });

  it('holds every R slot at its budget (never collapsed) and the medical lines, with no regulated words anywhere', () => {
    const view = mountP14(<AboutPage navigation={fakeNavigation()} />);
    for (const key of ['about.whatItIs', 'about.contact.line', 'about.accessibility.statement', 'about.controller']) {
      expect(view.allById(`${key}.held`)).toHaveLength(1);
    }
    expect(view.allById('about.medical.disclaimer.held')).toHaveLength(1);
    expect(view.allById('about.medical.consult.held')).toHaveLength(1);
    view.unmount();
  });

  it('the section headings are headers, in the spec\'s order', () => {
    const view = mountP14(<AboutPage navigation={fakeNavigation()} />);
    const headers = view.r.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'header').map((n) => n.props.children ?? n.props.accessibilityLabel);
    expect(headers.flat().filter((h: unknown) => typeof h === 'string')).toEqual(['About Kokonada', 'What Kokonada is', 'Contact', 'Accessibility', 'Legal', 'Credits']);
    view.unmount();
  });

  it('the contact link is exactly the bound address and opens mailto: with nothing appended', async () => {
    const view = mountP14(<AboutPage navigation={fakeNavigation()} />);
    const link = view.byId('about.contact.mail');
    expect(link.props.accessibilityRole).toBe('link');
    expect(view.texts()).toContain('privacy@kokonada.com');
    await act(async () => view.press("about.contact.mail"));
    expect(view.port.opened).toEqual(['mailto:privacy@kokonada.com']);
    expect(view.allById('about.mail.none')).toHaveLength(0);
    view.unmount();
  });

  it('a mail app that does not open shows "No mail app opened" and the address as selectable text; a later open clears it', async () => {
    const port = createAboutPortFake();
    port.failOpens(true);
    const view = mountP14(<AboutPage navigation={fakeNavigation()} />, { port });
    await act(async () => view.press('about.contact.mail'));
    await flush();
    expect(view.byId('about.mail.none').props.children).toBe('No mail app opened. The address is:');
    const address = view.byId('about.mail.address');
    expect([address.props.children, address.props.selectable]).toEqual(['privacy@kokonada.com', true]);
    port.failOpens(false);
    await act(async () => view.press('about.contact.mail'));
    expect(view.allById('about.mail.none')).toHaveLength(0);
    view.unmount();
  });

  it('legal: the policy row is always a link (never a blank slot); an unbundled terms or web-deletion row is held only in the lab, never a blank gap on the phone; once bundled, the policy row opens P1\'s reader', () => {
    const phone = mountP14(<AboutPage navigation={fakeNavigation()} />);
    expect(phone.allById('about.legal.privacy.held')).toHaveLength(0);
    expect(phone.byId('about.legal.privacy').props.accessibilityRole).toBe('link');
    expect(phone.allById('about.legal.terms.held')).toHaveLength(0);
    expect(phone.allById('about.legal.webDeletion.held')).toHaveLength(0);
    phone.unmount();
    const held = mountP14(<AboutPage navigation={fakeNavigation()} />, { lab: true });
    expect(held.allById('about.legal.privacy.held')).toHaveLength(1);
    expect(held.allById('about.legal.terms.held')).toHaveLength(1);
    expect(held.allById('about.legal.webDeletion.held')).toHaveLength(1);
    held.unmount();

    const port = createAboutPortFake({ bundled: ['privacy', 'terms'] });
    const view = mountP14(<AboutPage navigation={fakeNavigation()} />, { port });
    expect(view.byId('about.legal.privacy').props.accessibilityRole).toBe('link');
    expect(view.texts()).toContain(PRIVACY_POLICY_LABEL);
    act(() => view.press('about.legal.privacy'));
    expect(port.docs).toEqual(['privacy']);
    // the terms label is an R key: held, so on the phone the row is left out until the owner's words land
    expect(view.allById('about.legal.terms.held')).toHaveLength(0);
    view.unmount();
  });

  it('the operator line shows only when a distinct operator is named', () => {
    const own = mountP14(<AboutPage navigation={fakeNavigation()} />, { draft: { 'about.controller': 'Kokonada, operated by Kokonada.' } });
    expect(own.allById('about.controller')).toHaveLength(0);
    expect(own.allById('about.controller.held')).toHaveLength(0);
    own.unmount();
    const other = mountP14(<AboutPage navigation={fakeNavigation()} />, { draft: { 'about.controller': 'Kokonada, operated by Example Ltd.' } });
    expect(other.texts()).toContain('Kokonada, operated by Example Ltd.');
    other.unmount();
  });

  it('the medical statement is the page\'s content: ui.body, not a footnote', () => {
    const view = mountP14(<AboutPage navigation={fakeNavigation()} />);
    expect(view.r.root.findAll((n) => n.props.testID === 'about.medical' && n.props.variant === 'content').length).toBeGreaterThan(0);
    view.unmount();
  });

  it('the licences row is a button that pushes P14.licences; back pops', () => {
    const nav = fakeNavigation();
    const view = mountP14(<AboutPage navigation={nav} />);
    const row = view.byId('about.licences');
    expect(row.props.accessibilityRole).toBe('button');
    act(() => view.press('about.licences'));
    act(() => view.press('about.topBar.back'));
    expect(nav.calls).toEqual(['navigate:P14.licences', 'back']);
    view.unmount();
  });

  it('the Garmin line: absent with no Garmin surface; held in the lab and while a surface ships', () => {
    const none = mountP14(<AboutPage navigation={fakeNavigation()} />);
    expect(none.allById('about.garmin.tm.held')).toHaveLength(0);
    none.unmount();
    const lab = mountP14(<AboutPage navigation={fakeNavigation()} />, { lab: true });
    expect(lab.allById('about.garmin.tm.held')).toHaveLength(1);
    lab.unmount();
    const shipping = mountP14(<AboutPage navigation={fakeNavigation()} />, { port: createAboutPortFake({ garminSurface: true }) });
    expect(shipping.allById('about.garmin.tm.held')).toHaveLength(1);
    shipping.unmount();
  });

  it('no text on the page is capped or scaled down (DSN-037)', async () => {
    const port = createAboutPortFake({ version: { name: '1.0', code: 1, commit: 'abc' } });
    port.failOpens(true);
    const view = mountP14(<AboutPage navigation={fakeNavigation()} />, { port, lab: true });
    await act(async () => view.press('about.contact.mail'));
    const texts = view.r.root.findAll((n) => (n.type as unknown) === 'Text');
    expect(texts.length).toBeGreaterThan(5);
    for (const t of texts) expect([t.props.numberOfLines, t.props.adjustsFontSizeToFit, t.props.maxFontSizeMultiplier]).toEqual([undefined, undefined, undefined]);
    view.unmount();
  });
});
