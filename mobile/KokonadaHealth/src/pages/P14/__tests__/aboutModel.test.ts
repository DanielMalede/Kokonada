import { createAboutPortFake } from '../../../app/adapters/aboutAdapter';
import { buildLicenceSections, copyrightLines, initialOpenState, licenceParagraphs, operatorLine, legalRows, nativeText, openReducer, scriptOf, showsGarmin } from '../aboutModel';
import { FONT_NOTICES, LICENCE_TEMPLATES, NOTICE_TEXTS, PACKAGE_NOTICES } from '../licences/notices.generated';
import { NATIVE_NOTICES } from '../licences/nativeNotices';

// B3 P14 spec §2–§4, charter §3–§4: the page's pure logic. Which legal rows show (each document once bundled, M4;
// web deletion once hosted, CMP-082), the failed-open lines (RA-139 a), the Garmin line (CA-B3W2-04), the licence
// sections over the real generated notices and the curated native list, and each licence's copyright lines.

describe('legalRows', () => {
  it('a document row is a link once its document is bundled, held before; web deletion is held until hosted', () => {
    expect(legalRows(createAboutPortFake())).toEqual([
      { id: 'privacy', state: 'held' },
      { id: 'terms', state: 'held' },
      { id: 'webDeletion', state: 'held' },
    ]);
    expect(legalRows(createAboutPortFake({ bundled: ['privacy', 'terms'], webDeletionUrl: 'https://example.org/d' }))).toEqual([
      { id: 'privacy', state: 'link' },
      { id: 'terms', state: 'link' },
      { id: 'webDeletion', state: 'link' },
    ]);
  });
});

describe('the failed-open lines', () => {
  it('a rejection shows that row\'s line; a later success clears it; the two rows are independent', () => {
    let s = initialOpenState;
    expect(s).toEqual({ mail: false, webDeletion: false });
    s = openReducer(s, { target: 'mail', result: { ok: false } });
    expect(s).toEqual({ mail: true, webDeletion: false });
    s = openReducer(s, { target: 'webDeletion', result: { ok: false } });
    s = openReducer(s, { target: 'mail', result: { ok: true } });
    expect(s).toEqual({ mail: false, webDeletion: true });
  });

  it('an unchanged state is the same object, so a repeated failure does not re-render', () => {
    const s = openReducer(initialOpenState, { target: 'mail', result: { ok: false } });
    expect(openReducer(s, { target: 'mail', result: { ok: false } })).toBe(s);
  });
});

describe('the Garmin line', () => {
  it('shows only while a Garmin surface ships with the official tile, or in the lab', () => {
    expect(showsGarmin(createAboutPortFake(), false)).toBe(false);
    expect(showsGarmin(createAboutPortFake({ garminSurface: true }), false)).toBe(true);
    expect(showsGarmin(createAboutPortFake(), true)).toBe(true);
  });
});

describe('scriptOf', () => {
  it('Hebrew sets the Hebrew script; every other locale the Latin', () => {
    expect([scriptOf('he'), scriptOf('en'), scriptOf('en-XA')]).toEqual(['hebrew', 'latin', 'latin']);
  });
});

describe('copyrightLines', () => {
  it('takes every line that states a copyright, trimmed, in order', () => {
    expect(copyrightLines('MIT License\n\n  Copyright (c) 2020 A  \n(c) B\n© C\nPermission is granted. Copyright notices must stay.')).toEqual([
      'Copyright (c) 2020 A',
      '(c) B',
      '© C',
    ]);
    expect(copyrightLines('no holder here')).toEqual([]);
    // licence prose that merely starts with the word is not a statement (the OFL's own lines)
    expect(copyrightLines('copyright statement(s).\nCopyright Holder. This restriction\nCOPYRIGHT HOLDER BE LIABLE')).toEqual([]);
  });
});

describe('the licence sections over the real notices', () => {
  const sections = buildLicenceSections({ fonts: FONT_NOTICES, packages: PACKAGE_NOTICES, texts: NOTICE_TEXTS, native: NATIVE_NOTICES, templates: LICENCE_TEMPLATES });

  it('three sections in order: fonts (Heebo and Bellefair only, no dropped face; HX-8 forbids naming it), packages, Android libraries', () => {
    expect(sections.map((s) => s.id)).toEqual(['fonts', 'packages', 'native']);
    expect(sections[0].data.map((r) => r.name)).toEqual(['Bellefair', 'Heebo']);
    expect(sections[1].data).toHaveLength(PACKAGE_NOTICES.length);
  });

  it('the native list is never empty and names the cutover\'s required libraries', () => {
    const names = sections[2].data.map((r) => r.name);
    for (const required of ['Spotify App Remote SDK', 'AndroidX', 'Kotlin Standard Library', 'RxAndroidBle', 'Google Play services', 'Skia']) expect(names).toContain(required);
    expect(sections[2].data.find((r) => r.name === 'Spotify App Remote SDK')).toMatchObject({ version: '0.8.0', licence: 'Apache-2.0' });
  });

  it('every row carries a full, non-empty text and a unique key; the Heebo OFL text is whole', () => {
    const keys = new Set<string>();
    for (const s of sections) {
      for (const r of s.data) {
        expect(r.text.trim().length).toBeGreaterThan(0);
        keys.add(r.key);
      }
    }
    expect(keys.size).toBe(sections.reduce((n, s) => n + s.data.length, 0));
    const heebo = sections[0].data.find((r) => r.name === 'Heebo')!;
    expect(heebo.text).toContain('SIL OPEN FONT LICENSE Version 1.1');
    expect(heebo.copyright).toEqual(['Copyright 2014 The Heebo Project Authors (https://github.com/OdedEzer/heebo)']);
  });

  it('a native Apache entry is its copyright lines, then the full Apache text (about 10k characters, never truncated)', () => {
    const spotify = NATIVE_NOTICES.find((n) => n.name === 'Spotify App Remote SDK')!;
    const text = nativeText(spotify, LICENCE_TEMPLATES);
    expect(text.startsWith('Copyright (c) Spotify AB\n\nApache License\nVersion 2.0, January 2004')).toBe(true);
    expect(text.length).toBeGreaterThan(10000);
  });

  it('a native MIT or BSD entry puts its own copyright lines in the template\'s copyright line', () => {
    const skia = NATIVE_NOTICES.find((n) => n.name === 'Skia')!;
    const text = nativeText(skia, LICENCE_TEMPLATES);
    expect(text).toContain('Copyright (c) 2011 Google Inc. All rights reserved.');
    expect(text).not.toContain('{holder}');
  });
});

describe('licenceParagraphs (the Sheet reflows hard-wrapped text)', () => {
  it('joins single newlines into one flowing paragraph and keeps blank-line paragraphs', () => {
    expect(licenceParagraphs('one two\nthree four\n\nfive\nsix')).toEqual(['one two three four', 'five six']);
    expect(licenceParagraphs('a\r\nb\r\n\r\n\r\nc')).toEqual(['a b', 'c']);
  });

  it('keeps a rule line and a short all-caps heading on their own', () => {
    const text = 'Intro line\nwrapped\n------------\nSIL OPEN FONT LICENSE Version 1.1\n------------\n\nPREAMBLE\nThe goals\nof the OFL.';
    expect(licenceParagraphs(text)).toEqual(['Intro line wrapped', '------------', 'SIL OPEN FONT LICENSE Version 1.1', '------------', 'PREAMBLE', 'The goals of the OFL.']);
    // the last short line of a wrapped capitals paragraph is not a heading
    expect(licenceParagraphs('THE SOFTWARE IS PROVIDED AS IS, WITHOUT WARRANTY OF ANY KIND\nSOFTWARE.')).toEqual(['THE SOFTWARE IS PROVIDED AS IS, WITHOUT WARRANTY OF ANY KIND SOFTWARE.']);
  });

  it('drops the copyright lines the Sheet already shows above, once each', () => {
    const text = 'Copyright 2014 The Heebo Project Authors\n\nThis Font Software is licensed.';
    expect(licenceParagraphs(text, ['Copyright 2014 The Heebo Project Authors'])).toEqual(['This Font Software is licensed.']);
    // a line that is not in the shown set stays
    expect(licenceParagraphs(text, [])).toEqual(['Copyright 2014 The Heebo Project Authors', 'This Font Software is licensed.']);
  });

  it('loses no word of any real notice (only layout and the duplicated copyright lines)', () => {
    const words = (t: string) => t.split(/\s+/).filter(Boolean);
    for (const n of [...FONT_NOTICES, ...PACKAGE_NOTICES.slice(0, 40)]) {
      const text = NOTICE_TEXTS[n.text];
      const shown = copyrightLines(text);
      const joined = words(licenceParagraphs(text, shown).join(' '));
      const lost = words(text.split('\n').filter((l) => !shown.includes(l.trim())).join(' '));
      expect({ n: n.name, joined }).toEqual({ n: n.name, joined: lost });
    }
  });
});

describe('operatorLine', () => {
  it('is null when the operator is the product itself, the line otherwise', () => {
    expect(operatorLine('Kokonada, operated by Kokonada.')).toBeNull();
    expect(operatorLine('kokonada, operated by Kokonada')).toBeNull();
    expect(operatorLine('Kokonada, operated by Example Ltd.')).toBe('Kokonada, operated by Example Ltd.');
    expect(operatorLine('Kokonada, בהפעלת Kokonada.')).toBeNull();
    expect(operatorLine('Some other statement.')).toBe('Some other statement.');
  });
});
