// D352-1 (the designer's G8 round 1 of #352, P1; #345's UI-538 and the ConnectionBanner balance are the same defect):
// Android 14 and later scale text non-linearly, so token.lineHeight × fontScale is never a line's height on the device.
// Every reader of a line height takes it from the platform (LineStrut / FirstLineSlot); none multiplies a type token's
// line height by the window's font scale, and the old helper that did (glyphOffset) is gone.
import fs from 'fs';
import path from 'path';

const C = path.join(__dirname, '..', 'design', 'v2', 'components');
const READERS = [
  'InlineNotice/actionLayout.ts',
  'InlineNotice/InlineNotice.tsx',
  'StatusMark/StatusMark.tsx',
  'Checkbox/Checkbox.tsx',
  'ConsentDocument/ConsentDocument.tsx',
  'ReservedSlot/ReservedSlot.tsx',
  'ConnectionBanner/ConnectionBanner.tsx',
  'TrackMeta/TrackMeta.tsx',
];
const code = (f: string) =>
  fs
    .readFileSync(path.join(C, f), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('shadow: no line height from token × fontScale (D352-1)', () => {
  it.each(READERS)('%s multiplies no line height by the font scale', (f) => {
    const src = code(f);
    expect(src).not.toMatch(/lineHeight\s*\*\s*\w*fontScale/i);
    expect(src).not.toMatch(/fontScale\s*\*\s*[\w.[\]'"]*lineHeight/i);
    expect(src).not.toMatch(/lineHeight\s*,\s*fontScale/);
    expect(src).not.toMatch(/glyphOffset/);
  });

  it.each(READERS.filter((f) => !f.endsWith('actionLayout.ts')))('%s takes its line from the platform strut', (f) => {
    expect(code(f)).toMatch(/from '\.\.\/LineStrut\/LineStrut\.tsx'/);
  });

  it('the strut itself reads no font scale', () => {
    expect(code('LineStrut/LineStrut.tsx')).not.toMatch(/fontScale|useWindowDimensions|PixelRatio/);
  });
});
