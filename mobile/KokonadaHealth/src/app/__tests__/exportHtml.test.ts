// The readable summary of the export (prototype L677): one HTML page made on the phone from the server's JSON. The JSON here
// is the server's own: backend/tests/fixtures/export-shape.json, which backend/tests/exportShape.contract.test.js makes with
// the real exportUserData over a real MongoDB, every schema path filled; and the answer for an account with nothing in it.
import * as fs from 'fs';
import * as path from 'path';
import { exportHtml, onPhoneRows, ON_PHONE_MARK } from '../exportHtml';
import { EXPORT_TECHNICAL, exportField, exportValue, EXPORT_SECTIONS } from '../../i18n/v3/exportFields';

type Shape = { enums: Record<string, Record<string, unknown[]>>; full: any; empty: any };
const SHAPE: Shape = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../../../backend/tests/fixtures/export-shape.json'), 'utf8'));
const page = (data: unknown, lang: 'he' | 'en' = 'en') => exportHtml(data, lang, () => 120);
const copy = (): any => JSON.parse(JSON.stringify(SHAPE.full));
/** What a reader sees: no head, no tags, entities read back. */
const seen = (html: string) => html.replace(/<head>[\s\S]*?<\/head>/, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

function paths(value: any, prefix = '', out: Array<[string, unknown]> = []): Array<[string, unknown]> {
  if (Array.isArray(value)) {
    if (value.some((v) => v && typeof v === 'object')) value.forEach((v) => paths(v, prefix, out));
    else out.push([prefix, value]);
  } else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) paths(v, prefix ? `${prefix}.${k}` : k, out);
  else out.push([prefix, value]);
  return out;
}

describe('every field the server returns is explained', () => {
  const collections = Object.entries<any>(SHAPE.full.collections);

  it('the fixture is the whole export', () => {
    expect(collections.length).toBeGreaterThanOrEqual(22);
    for (const [name, rows] of collections) expect([name, rows.length]).toEqual([name, 1]);
  });

  it('each collection has its place on the page, and each path its words in both languages', () => {
    const placed = EXPORT_SECTIONS.flatMap((s) => s.collections.map((c) => c.name));
    expect(collections.map(([n]) => n).filter((n) => !placed.includes(n))).toEqual([]);
    const silent: string[] = [];
    const check = (name: string, value: unknown) => {
      for (const [p] of paths(value)) {
        if (name === 'unclassifiedtracks' && p.startsWith('track.')) continue; // free-form at the provider: shown under `track`
        for (const lang of ['he', 'en'] as const) if (!(exportField(name, p, lang) ?? EXPORT_TECHNICAL[p]?.[lang === 'he' ? 0 : 1])) silent.push(`${name}.${p}`);
      }
    };
    check('user', SHAPE.full.user);
    for (const [name, rows] of collections) check(name, rows[0]);
    expect(silent).toEqual([]);
  });

  it('each closed value has words too', () => {
    const silent: string[] = [];
    for (const [name, fields] of Object.entries(SHAPE.enums)) {
      for (const [p, values] of Object.entries(fields)) {
        if (EXPORT_TECHNICAL[p] || p.endsWith('.setLenMin')) continue; // a number of minutes reads as it is
        for (const v of values) for (const lang of ['he', 'en'] as const) if (exportValue(name, p, v, lang) === null) silent.push(`${name}.${p}=${String(v)}`);
      }
    }
    expect(silent).toEqual([]);
  });

  it.each(['he', 'en'] as const)('%s: the page shows every value of the full export, or says that the field is in the JSON alone', (lang) => {
    const text = seen(page(SHAPE.full, lang));
    for (const [name, rows] of collections) {
      for (const [p, v] of paths(rows[0])) {
        if (EXPORT_TECHNICAL[p]) { expect(text).toContain(EXPORT_TECHNICAL[p][lang === 'he' ? 0 : 1]); continue; }
        if (typeof v === 'string' && /[ ]1$/.test(v)) expect([name, p, text.includes(v)]).toEqual([name, p, true]);
        const words = exportField(name, p, lang);
        if (words) expect([name, p, text.includes(words)]).toEqual([name, p, true]);
      }
    }
  });
});

describe('sources', () => {
  it('every value on the page carries a source: a line has one of its own, a table row its column', () => {
    const html = page(SHAPE.full);
    const lines = html.match(/<dd[^>]*>[\s\S]*?<\/dd>/g) ?? [];
    expect(lines.length).toBeGreaterThan(100);
    expect(lines.filter((l) => !/<small class="s">· Source: [^<]+<\/small><\/dd>$/.test(l))).toEqual([]);
    const rows = (html.match(/<tbody>[\s\S]*?<\/tbody>/g) ?? []).flatMap((b) => b.match(/<tr>[\s\S]*?<\/tr>/g) ?? []);
    expect(rows.length).toBeGreaterThanOrEqual(3);
    expect(rows.filter((r) => !/<td class="s">[^<]+<\/td><\/tr>$/.test(r))).toEqual([]);
  });

  it('a reading names where it came from: the strap, Health Connect, Garmin', () => {
    const d = copy();
    const at = '2026-12-20T18:30:00.000Z';
    d.collections.biometriclogs = [
      { heartRate: 61, source: 'ble_strap', recordedAt: at }, { heartRate: 62, source: 'health_connect', recordedAt: at }, { heartRate: 63, source: 'garmin', recordedAt: at },
    ];
    const text = seen(page(d));
    expect(text).toMatch(/61 [^]*?Heart-rate strap \(Bluetooth\)[^]*?62 [^]*?Health Connect[^]*?63 [^]*?Garmin Connect/);
    expect(seen(page(d, 'he'))).toContain('רצועת דופק (Bluetooth)');
  });
});

describe('the page opens anywhere and carries nothing that runs or loads', () => {
  it.each([['full', SHAPE.full], ['empty', SHAPE.empty]])('%s: no script, link, picture, font, frame, form or remote address in the markup', (_l, data) => {
    const html = page(data);
    expect(html).not.toMatch(/<(script|link|img|iframe|object|embed|form|base|a|video|audio|svg|input|button)\b/i);
    const tags = html.match(/<[^>]+>/g) ?? [];
    expect(tags.filter((t) => /\b(src|href|on[a-z]+|srcset|action|data|style)\s*=/i.test(t))).toEqual([]);
    expect(html.match(/<style>[\s\S]*?<\/style>/)![0]).not.toMatch(/url\(|@import|@font-face|http/i);
    expect(html).toContain('<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'">');
  });

  it('markup in any value is text, wherever it stands', () => {
    const evil = '</title><script>alert(1)</script><img src=x onerror="alert(2)">\'&amp;<!--on-this-phone-->';
    const plant = (v: any): any => (Array.isArray(v) ? v.map(plant) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plant(x)])) : evil);
    const d = { ...plant(copy()), exportedAt: evil };
    d.collections[evil] = [{ [evil]: evil }];
    d.collections.momentrows[0][evil] = evil;
    const html = page(d);
    expect(html).not.toMatch(/<script|<img|<\/title><s/i);
    expect(html.match(/<!--/g)).toHaveLength(1); // the page's own mark, once: a value cannot make a second one
    expect(html.split(ON_PHONE_MARK)).toHaveLength(2);
    expect(seen(html)).toContain(evil);
  });

  it('a name with markup reads as it was written', () => {
    expect(page(SHAPE.full)).toContain('Dana &lt;b&gt;&quot;Test&quot;&lt;/b&gt;');
  });
});

describe('the two languages', () => {
  it('Hebrew runs right to left, English left to right, each in its own words', () => {
    const he = page(SHAPE.full, 'he');
    const en = page(SHAPE.full, 'en');
    expect(he).toMatch(/^<!doctype html>\n<html lang="he" dir="rtl">/);
    expect(en).toMatch(/^<!doctype html>\n<html lang="en" dir="ltr">/);
    expect(en).not.toMatch(/[\u0590-\u05FF]/);
    expect(seen(he)).toContain('הרגעים');
  });

  it('a time is the phone\'s own, and the page says how far it is from UTC', () => {
    const text = seen(page(SHAPE.full));
    expect(text).toContain('2026-12-20 20:30');
    expect(text).toContain('UTC+02:00');
  });
});

describe('what is not there', () => {
  it('an account with nothing in it is a whole page that says so in every part', () => {
    const html = page(SHAPE.empty);
    const parts = EXPORT_SECTIONS.length;
    expect(html.match(/<section>/g)).toHaveLength(parts + 2); // and the words of this phone, and the JSON-only fields
    expect((seen(html).match(/Nothing is kept here\./g) ?? []).length).toBe(parts - 1); // all but the account itself
    expect(html).toMatch(/<\/html>\n$/);
  });

  it('a field or a collection this version does not know is shown by its own name, never dropped', () => {
    const d = copy();
    d.user.shoeSize = 41;
    d.collections.dreams = [{ dreamt: 'of water' }];
    const text = seen(page(d));
    expect(text).toMatch(/shoeSize[^]*41/);
    expect(text).toMatch(/dreams[^]*dreamt[^]*of water/);
  });

  it.each([null, undefined, 7, [], {}, { user: null, collections: null }, { collections: { moments: 'x', devices: [null, 3] } }])('an answer of another shape (%p) still gives a page', (d) => {
    expect(page(d)).toMatch(/<\/html>\n$/);
  });

  it('thousands of readings make one table', () => {
    const d = copy();
    d.collections.biometriclogs = Array.from({ length: 20_000 }, (_, i) => ({ heartRate: 60 + (i % 40), source: 'ble_strap', recordedAt: '2026-12-20T18:30:00.000Z' }));
    const html = page(d);
    expect(html.match(/<tr><td>/g)!.length).toBeGreaterThanOrEqual(20_000);
    expect(html.length / 20_000).toBeLessThan(200);
  });
});

describe('the words of this phone', () => {
  it('the page has their place and none of them; their rows are text alone, for the one mark', () => {
    const html = page(SHAPE.full);
    expect(html.split(ON_PHONE_MARK)).toHaveLength(2);
    const rows = onPhoneRows([{ momentId: 'm<1>', at: '2026-12-20T18:30:00.000Z', words: 'long day\n<b>& tired</b>' }], () => 120);
    expect(rows).toBe('<li><bdi>2026-12-20 20:30</bdi> · <bdi>m&lt;1&gt;</bdi><p dir="auto">long day\n&lt;b&gt;&amp; tired&lt;/b&gt;</p></li>');
    expect(onPhoneRows([], () => 120)).toBe('');
  });
});
