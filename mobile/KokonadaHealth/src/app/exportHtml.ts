// The readable summary of the export (prototype L677): one HTML page, made on this phone from the server's JSON (H-49). Pure.
// It opens in any browser with no network: no script, link, picture or font, and its own policy forbids every load. Every
// value is escaped, every field is in words (src/i18n/v3/exportFields.ts), every value names its source. A field or a
// collection this version does not know is shown by its own name, never dropped.
//
// The words that live on this phone alone are not here: the page has one mark for them (ON_PHONE_MARK), and native code puts
// their rows there when the person saves or shares, so the copy that waits on the phone never holds them.
import {
  EXPORT_PAGE, EXPORT_SECTIONS, EXPORT_SOURCES, EXPORT_TECHNICAL, exportField, exportValue, fieldOf, type Collection, type Pair, type SourceKey,
} from '../i18n/v3/exportFields';
import { isLearnedKey } from '../i18n/v3/strings.learned';
import { t, type Lang } from '../i18n/v3/t';

/** Also in android share/ExportFiles.kt. An escaped value has no "<", so it can never make a second one. */
export const ON_PHONE_MARK = '<!--on-this-phone-->';

type Row = Record<string, unknown>;
/** Minutes east of UTC on this phone at that time. */
type Offset = (ms: number) => number;
const phoneOffset: Offset = (ms) => -new Date(ms).getTimezoneOffset();

const ENTITY: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Text for the page. Control characters have no place in it; a tab and a line break stay. */
// eslint-disable-next-line no-control-regex
const esc = (v: unknown): string => String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"']/g, (c) => ENTITY[c]);
/** A value stands apart from the sentence around it, whichever way it is written. */
const bdi = (v: unknown): string => `<bdi>${esc(v)}</bdi>`;
const isRow = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v);
const isEmpty = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);
const two = (n: number) => String(n).padStart(2, '0');
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

function time(v: unknown, offset: Offset): string {
  const ms = typeof v === 'string' ? Date.parse(v) : NaN;
  if (!Number.isFinite(ms)) return String(v);
  const x = new Date(ms + offset(ms) * 60_000);
  return `${x.getUTCFullYear()}-${two(x.getUTCMonth() + 1)}-${two(x.getUTCDate())} ${two(x.getUTCHours())}:${two(x.getUTCMinutes())}`;
}
const utc = (minutes: number) => `UTC${minutes < 0 ? '-' : '+'}${two(Math.floor(Math.abs(minutes) / 60))}:${two(Math.abs(minutes) % 60)}`;

/** The values of a row by path, a list's positions left out: `library.name` for each track of the library. A field that has words is taken whole. */
function flat(value: unknown, known: (path: string) => boolean, prefix = '', out: Array<[string, unknown]> = []): Array<[string, unknown]> {
  if (Array.isArray(value) && value.some((v) => typeof v === 'object' && v !== null)) value.forEach((v) => flat(v, known, prefix, out));
  else if (isRow(value) && !known(prefix)) for (const [k, v] of Object.entries(value)) flat(v, known, prefix ? `${prefix}.${k}` : k, out);
  else out.push([prefix, value]);
  return out;
}

const STYLE = 'body{font:16px/1.5 system-ui,sans-serif;max-width:60rem;margin:0 auto;padding:1rem;color:#1b1b1f;background:#fff}'
  + 'h2{margin-top:2.5rem;border-top:1px solid #ccc;padding-top:1rem}dl{border:1px solid #ddd;border-radius:.75rem;padding:.75rem 1rem}'
  + 'dl div{margin:.4rem 0}dt{font-size:.85rem;color:#55555f}dd{margin:0;overflow-wrap:anywhere}li p{margin:0 0 1rem;white-space:pre-wrap}'
  + 'code{font-size:.7rem;color:#5f5f69;direction:ltr;unicode-bidi:isolate}.s{font-size:.8rem;color:#55555f}'
  + '.t{overflow-x:auto}table{border-collapse:collapse}th,td{text-align:start;padding:.25rem .75rem;border-bottom:1px solid #ddd;vertical-align:top}'
  + '@media(prefers-color-scheme:dark){body{color:#ececf1;background:#151518}dt,.s,code{color:#a9a9b4}dl,th,td,h2{border-color:#3a3a42}}';

export function exportHtml(data: unknown, lang: Lang, offset: Offset = phoneOffset): string {
  const w = (p: Pair) => esc(p[lang === 'he' ? 0 : 1]);
  const all = isRow(data) ? data : {};
  const collections = isRow(all.collections) ? all.collections : {};

  /** Points are kept as JSON text: [{x, y}] with x how pleasant and y how much energy. */
  const points = (v: unknown): string => {
    let read: unknown = v;
    try { if (typeof v === 'string') read = JSON.parse(v); } catch { return bdi(v); }
    const list: unknown[] = Array.isArray(read) ? read : [read];
    if (!list.every((p): p is { x: number; y: number } => isRow(p) && typeof p.x === 'number' && typeof p.y === 'number')) return bdi(typeof v === 'string' ? v : JSON.stringify(v));
    return list.map((p) => `${w(EXPORT_PAGE.pleasant)} ${bdi(p.x)}, ${w(EXPORT_PAGE.energy)} ${bdi(p.y)}`).join(' · ');
  };
  /** The sentence of the learning screen for that row. */
  const learned = (v: unknown, row: Row): string => {
    const sign = Math.sign(typeof row.value === 'number' ? row.value : 0) + 1;
    const word = (String(v).endsWith('.fit') ? ['misses', 'mixed', 'fits'] : ['softer', 'steadier', 'livelier'])[sign];
    const key = `learned.${String(v)}.${word}`;
    return isLearnedKey(key) ? esc(t(key, lang)) : bdi(v);
  };
  const one = (c: Collection, path: string, v: unknown, row: Row): string => {
    const kind = fieldOf(c.name, path)?.k;
    if (kind === 'date') return bdi(time(v, offset));
    if (kind === 'points') return points(v);
    if (kind === 'facet') return learned(v, row);
    const word = exportValue(c.name, path, v, lang);
    return word !== null ? esc(word) : bdi(typeof v === 'object' ? JSON.stringify(v) : v);
  };
  const show = (c: Collection, path: string, v: unknown, row: Row) => (Array.isArray(v) ? v.map((x) => one(c, path, x, row)).join(', ') : one(c, path, v, row));

  /** The field's words and, small, its name in the JSON. */
  const label = (c: Collection, path: string) => {
    const words = exportField(c.name, path, lang);
    return `${words === null ? '' : `${esc(words)} `}<code>${esc(path)}</code>`;
  };
  const source = (s: unknown): string => (typeof s === 'string' && has(EXPORT_SOURCES, s) ? w(EXPORT_SOURCES[s as SourceKey]) : esc(isEmpty(s) ? 'Kokonada' : s));
  const sourceOf = (c: Collection, path: string, row: Row): string => {
    if (c.name === 'user' && row.ssoProvider === 'google' && ['email', 'displayName', 'avatarUrl'].includes(path)) return source('google');
    const s = fieldOf(c.name, path)?.s ?? (c.source === 'row' ? row.source : c.source);
    // A set of an earlier version may be YouTube's.
    return source(s === 'spotify' && (row.musicProvider === 'youtube' || row.provider === 'youtube') ? 'youtube' : s);
  };
  const values = (c: Collection, row: Row) => flat(row, (p) => fieldOf(c.name, p) !== undefined).filter(([p, v]) => !isEmpty(v) && !has(EXPORT_TECHNICAL, p));

  const card = (c: Collection, row: Row): string => {
    const lines = values(c, row).map(([p, v]) => `<div><dt>${label(c, p)}</dt><dd>${show(c, p, v, row)} <small class="s">· ${w(EXPORT_PAGE.source)}: ${sourceOf(c, p, row)}</small></dd></div>`);
    return lines.length ? `<dl>${lines.join('')}</dl>` : '';
  };
  const table = (c: Collection, rows: Row[]): string => {
    const read = rows.map((r) => new Map(values(c, r)));
    const found = new Set<string>();
    for (const m of read) for (const p of m.keys()) if (p !== 'source') found.add(p); // the source is the last column
    const columns = [...Object.keys(c.fields).filter((p) => found.has(p)), ...[...found].filter((p) => !fieldOf(c.name, p))];
    const head = columns.map((p) => `<th>${label(c, p)}</th>`).join('');
    const body = rows.map((r, i) => `<tr>${columns.map((p) => `<td>${read[i].has(p) ? show(c, p, read[i].get(p), r) : ''}</td>`).join('')}<td class="s">${sourceOf(c, 'source', r)}</td></tr>`);
    return `<div class="t"><table><thead><tr>${head}<th>${w(EXPORT_PAGE.source)} <code>source</code></th></tr></thead><tbody>${body.join('\n')}</tbody></table></div>`;
  };
  const rowsOf = (v: unknown): Row[] => (Array.isArray(v) ? v.filter(isRow) : []);
  const part = (c: Collection, rows: Row[]): string => (rows.length ? `<h3>${w(c.title)}</h3>\n${c.table ? table(c, rows) : rows.map((r) => card(c, r)).join('\n')}\n` : '');

  const sections = EXPORT_SECTIONS.map((s) => {
    const body = s.collections.map((c) => part(c, c.name === 'user' ? (isRow(all.user) ? [all.user] : []) : rowsOf(collections[c.name]))).join('');
    return `<section>\n<h2>${esc(t(s.title, lang))}</h2>\n<p>${esc(t(s.sub, lang))}</p>\n${body || `<p>${w(EXPORT_PAGE.nothing)}</p>\n`}</section>`;
  });

  const placed = new Set(EXPORT_SECTIONS.flatMap((s) => s.collections.map((c) => c.name)).filter((n) => n !== 'user'));
  const other = Object.entries(collections).filter(([name]) => !placed.has(name))
    .map(([name, rows]) => part({ name: `?${name}`, title: [name, name], source: 'kokonada', fields: {} }, rowsOf(rows))).join('');
  if (other) sections.push(`<section>\n<h2>${w(EXPORT_PAGE.other)}</h2>\n<p>${w(EXPORT_PAGE.otherAbout)}</p>\n${other}</section>`);
  sections.push(`<section>\n<h2>${w(EXPORT_PAGE.phoneTitle)}</h2>\n<p>${w(EXPORT_PAGE.phoneAbout)}</p>\n<ul>${ON_PHONE_MARK}</ul>\n</section>`);
  const tech = Object.entries(EXPORT_TECHNICAL).map(([p, words]) => `<li>${w(words)} <code>${esc(p)}</code></li>`).join('');
  sections.push(`<section>\n<h2>${w(EXPORT_PAGE.techTitle)}</h2>\n<ul>${tech}</ul>\n</section>`);

  const madeMs = typeof all.exportedAt === 'string' ? Date.parse(all.exportedAt) : NaN;
  const made = Number.isFinite(madeMs) ? `<p>${w(EXPORT_PAGE.made)}: ${bdi(time(all.exportedAt, offset))}. ${w(EXPORT_PAGE.clock)} (${bdi(utc(offset(madeMs)))}).</p>\n` : '';
  return `<!doctype html>
<html lang="${lang}" dir="${lang === 'he' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<meta name="referrer" content="no-referrer">
<meta name="format-detection" content="telephone=no, email=no, address=no">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${w(EXPORT_PAGE.title)}</title>
<style>${STYLE}</style>
</head>
<body>
<h1>${w(EXPORT_PAGE.title)}</h1>
${made}<p>${w(EXPORT_PAGE.about)}</p>
${sections.join('\n')}
</body>
</html>
`;
}

/** The rows of the words kept on this phone, for ON_PHONE_MARK. They hold no words of the page's own, so one language fits both. */
export function onPhoneRows(rows: ReadonlyArray<{ momentId: string; at: string; words: string }>, offset: Offset = phoneOffset): string {
  return rows.map((r) => `<li>${bdi(time(r.at, offset))} · ${bdi(r.momentId)}<p dir="auto">${esc(r.words)}</p></li>`).join('');
}
