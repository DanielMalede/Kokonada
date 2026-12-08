import { APP_VERSION_CODE, APP_VERSION_NAME } from '../../../appVersion';
import { createAboutAdapter, createAboutPortFake, PRIVACY_CONTACT } from '../../../app/adapters/aboutAdapter';
import type { LegalDoc, LegalDocName, ShellLinksPort } from '../../../app/ports/shell';

// B3 P14 charter §8 "the about port": the mail opens exactly `mailto:` + the bound contact, a rejection is a result
// the page draws (the address shown), canOpenURL is never asked (RA-121), and the web-deletion link opens only once
// it is hosted (CMP-082; RA-139 a). The OS side is a stateful fake of Linking that records every URL it was given.

function fakeLinking(reject = false) {
  const opened: string[] = [];
  return {
    opened,
    canOpenURL: () => {
      throw new Error('canOpenURL must never be called (RA-121)');
    },
    openURL: (url: string) => {
      opened.push(url);
      return reject ? Promise.reject(new Error('no activity')) : Promise.resolve(true);
    },
  };
}

function fakeLinks(bundled: readonly LegalDocName[]) {
  const pushed: LegalDocName[] = [];
  const doc = (name: LegalDocName): LegalDoc => ({ doc: name, language: 'en', version: 1, dateLabel: 'd', title: 't', sections: [] });
  const links: ShellLinksPort = {
    openLegalDoc: (d) => {
      pushed.push(d);
    },
    resolveLegalDoc: (d) => (bundled.includes(d) ? doc(d) : null),
  };
  return { links, pushed };
}

describe('createAboutAdapter', () => {
  it('the mail is exactly mailto: + the bound contact, and the contact is privacy@kokonada.com (DEC-194 item 22)', async () => {
    const linking = fakeLinking();
    const port = createAboutAdapter({ links: fakeLinks([]).links, language: 'en', linking });
    expect(PRIVACY_CONTACT).toBe('privacy@kokonada.com');
    expect(port.contactAddress).toBe(PRIVACY_CONTACT);
    await expect(port.openMail()).resolves.toEqual({ ok: true });
    expect(linking.opened).toEqual(['mailto:privacy@kokonada.com']);
  });

  it('a rejected mail open is { ok: false }, never a throw, and canOpenURL is never asked', async () => {
    const linking = fakeLinking(true);
    const port = createAboutAdapter({ links: fakeLinks([]).links, language: 'en', linking });
    await expect(port.openMail()).resolves.toEqual({ ok: false });
    expect(linking.opened).toEqual(['mailto:privacy@kokonada.com']);
  });

  it('the web-deletion link: not hosted is { ok: false } with no open; hosted opens its address; a rejection is { ok: false }', async () => {
    const none = fakeLinking();
    const unhosted = createAboutAdapter({ links: fakeLinks([]).links, language: 'en', linking: none });
    expect(unhosted.webDeletionUrl).toBeNull();
    await expect(unhosted.openWebDeletion()).resolves.toEqual({ ok: false });
    expect(none.opened).toEqual([]);

    const ok = fakeLinking();
    const hosted = createAboutAdapter({ links: fakeLinks([]).links, language: 'en', linking: ok, webDeletionUrl: 'https://example.org/delete' });
    await expect(hosted.openWebDeletion()).resolves.toEqual({ ok: true });
    expect(ok.opened).toEqual(['https://example.org/delete']);

    const refused = createAboutAdapter({ links: fakeLinks([]).links, language: 'en', linking: fakeLinking(true), webDeletionUrl: 'https://example.org/delete' });
    await expect(refused.openWebDeletion()).resolves.toEqual({ ok: false });
  });

  it('a document row shows once it is bundled for the page\'s catalog, and opens through the shell\'s reader', () => {
    const { links, pushed } = fakeLinks(['privacy']);
    const port = createAboutAdapter({ links, language: 'en', linking: fakeLinking() });
    expect(port.legalDocBundled('privacy')).toBe(true);
    expect(port.legalDocBundled('terms')).toBe(false);
    port.openLegalDoc('terms');
    expect(pushed).toEqual(['terms']);
  });

  it('the version is the native versionName and versionCode (appVersion.ts), with no commit until P14-B; no Garmin surface by default', () => {
    const port = createAboutAdapter({ links: fakeLinks([]).links, language: 'en', linking: fakeLinking() });
    expect(port.version()).toEqual({ name: APP_VERSION_NAME, code: APP_VERSION_CODE, commit: null });
    expect(port.garminSurface()).toBe(false);
  });
});

describe('createAboutPortFake', () => {
  it('records its opens, and fails them on demand', async () => {
    const fake = createAboutPortFake();
    await expect(fake.openMail()).resolves.toEqual({ ok: true });
    fake.failOpens(true);
    await expect(fake.openMail()).resolves.toEqual({ ok: false });
    fake.openLegalDoc('privacy');
    expect(fake.opened).toEqual(['mailto:privacy@kokonada.com', 'mailto:privacy@kokonada.com']);
    expect(fake.docs).toEqual(['privacy']);
  });
});
