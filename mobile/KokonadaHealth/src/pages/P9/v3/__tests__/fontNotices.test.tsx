// CMP-117: the app ships each bundled font family's copyright line and the full OFL 1.1 text, and the licences
// document shows them. The notices are generated from assets/fonts/OFL-<Family>.txt, never typed by hand, so this
// goes red when a licence file changes without `node scripts/fonts/generateFontNotices.mjs`.
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { accountMount } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { FONT_NOTICES } from '../fontNotices.generated';
import { fontNoticesModule } from '../../../../../scripts/fonts/fontNotices.mjs';
import { DocScreen } from '../DocScreen';

const APP_ROOT = path.resolve(__dirname, '../../../../..');
const FONTS = path.join(APP_ROOT, 'assets/fonts');
const lf = (s: string) => s.replace(/\r\n/g, '\n');
const files = fs.readdirSync(FONTS).filter((f) => /^OFL-.+\.txt$/.test(f)).sort();

describe('font notices (generated from assets/fonts/OFL-*.txt)', () => {
  it('there is one notice for each OFL file on disk, named for its family', () => {
    expect(files).toEqual(['OFL-Bellefair.txt', 'OFL-Heebo.txt']);
    expect(FONT_NOTICES.map((n) => n.family)).toEqual(files.map((f) => f.replace(/^OFL-|\.txt$/g, '')));
  });

  it.each(files)('%s: the generated licence is the file byte for byte (newlines normalised), and its copyright is the first line', (file) => {
    const text = lf(fs.readFileSync(path.join(FONTS, file), 'utf8'));
    const notice = FONT_NOTICES.find((n) => `OFL-${n.family}.txt` === file)!;
    expect(notice.licence).toBe(text);
    expect(notice.copyright).toBe(text.split('\n')[0]);
    expect(notice.copyright).toMatch(/^Copyright \d{4} The .+ Project Authors/);
    expect(notice.licence).toContain('SIL OPEN FONT LICENSE Version 1.1');
  });

  it('carries the version the README names for each family', () => {
    expect(Object.fromEntries(FONT_NOTICES.map((n) => [n.family, n.version]))).toEqual({ Bellefair: '1.003', Heebo: '3.100' });
  });

  it('the committed module is what the generator makes from the files now', () => {
    const committed = fs.readFileSync(path.join(__dirname, '../fontNotices.generated.ts'), 'utf8');
    expect(committed).toBe(fontNoticesModule(FONTS));
  });
});

describe('the licences document shows the font notices', () => {
  it('each family: its name and version, its copyright line and its full licence text, exactly', async () => {
    const h = await accountMount();
    h.s().openDoc('licenses');
    const r = await h.mount(<DocScreen />);
    const shown = texts(r.root);
    for (const n of FONT_NOTICES) {
      expect(shown).toContain(`${n.family} ${n.version}`);
      expect(shown).toContain(n.copyright);
      expect(shown).toContain(n.licence);
      const raw = lf(fs.readFileSync(path.join(FONTS, `OFL-${n.family}.txt`), 'utf8'));
      expect(shown).toContain(raw);
    }
  });

  it('the licence text is laid out left to right, in the Hebrew UI too', async () => {
    const h = await accountMount();
    h.s().openDoc('licenses');
    const r = await h.mount(<DocScreen />);
    for (const n of FONT_NOTICES) {
      const node = r.root.findAll((x) => x.props.testID === `font-licence-${n.family}` && typeof x.type === 'string')[0];
      expect(node).toBeDefined();
      const style = ([] as object[]).concat(node.props.style).flat(3).filter(Boolean).reduce((a, s) => ({ ...a, ...s }), {}) as { writingDirection?: string; textAlign?: string };
      expect(style.writingDirection).toBe('ltr');
      expect(style.textAlign).toBe('left');
    }
  });
});
