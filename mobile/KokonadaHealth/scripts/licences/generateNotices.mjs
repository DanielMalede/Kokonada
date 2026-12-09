// The open-source notices generator (B3 P14 charter §2 C-P14-1; fork P14-A A′; RA-122, QA-163, CMP-119).
//
//   node scripts/licences/generateNotices.mjs                      write src/pages/P14/licences/notices.generated.ts
//   node scripts/licences/generateNotices.mjs --check              exit 1 when the committed file is not the output
//   node scripts/licences/generateNotices.mjs --sources <map.json> narrow to the packages a release bundle's source
//                                                                  map lists (`sources`, or Metro's indexed `sections`)
//   node scripts/licences/generateNotices.mjs --root <dir>         another app root
//
// What it reads: package-lock.json's production closure (every `node_modules/…` entry that is not dev, not a linked
// local package, and not a host-only binary with an `os` or `cpu` constraint, which is never in the app), and the
// licence files each installed package ships (LICENSE, LICENCE, UNLICENSE, COPYING, with any suffix). An optional entry
// nobody installed is skipped; a production entry nobody installed stops the run (the lock and the install drifted).
//
// A package with no licence file stops the run, unless CURATED names its copyright holder: then the text is the SPDX
// template for its licence with that holder, and the notice says it was curated. A licence with no template is never
// guessed: it stops the run too.
//
// The output is sorted (name, then version, by code point), each distinct text is stored once, line endings are LF and
// trailing blanks are cut, so two runs over the same lockfile and install are byte-identical (RA-122).
//
// Exit codes: 0 written or up to date · 1 --check found drift · 2 the run could not complete.

import fs from 'node:fs';
import path from 'node:path';

const OUT = 'src/pages/P14/licences/notices.generated.ts';
const LICENCE_FILE = /^(?:un)?licen[cs]e(?:[-._].*)?$|^copying(?:[-._].*)?$/i;
const META = 'Meta Platforms, Inc. and affiliates.';

/**
 * The canonical licence texts: the templates a curated notice is filled from, and the texts the hand-curated native
 * list (nativeNotices.ts) cites by SPDX id. `{holder}` is the copyright line's holder.
 */
export const LICENCE_TEMPLATES = Object.freeze({
  MIT: [
    'MIT License',
    '',
    'Copyright (c) {holder}',
    '',
    'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:',
    '',
    'The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.',
    '',
    'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.',
  ].join('\n'),
  ISC: [
    'ISC License',
    '',
    'Copyright (c) {holder}',
    '',
    'Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.',
    '',
    'THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.',
  ].join('\n'),
  'BSD-3-Clause': [
    'BSD 3-Clause License',
    '',
    'Copyright (c) {holder}',
    '',
    'Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:',
    '',
    '1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.',
    '',
    '2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.',
    '',
    '3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.',
    '',
    'THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.',
  ].join('\n'),
  'Apache-2.0': "Apache License\nVersion 2.0, January 2004\nhttp://www.apache.org/licenses/\n\nTERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION\n\n1. Definitions.\n\n\"License\" shall mean the terms and conditions for use, reproduction,\nand distribution as defined by Sections 1 through 9 of this document.\n\n\"Licensor\" shall mean the copyright owner or entity authorized by\nthe copyright owner that is granting the License.\n\n\"Legal Entity\" shall mean the union of the acting entity and all\nother entities that control, are controlled by, or are under common\ncontrol with that entity. For the purposes of this definition,\n\"control\" means (i) the power, direct or indirect, to cause the\ndirection or management of such entity, whether by contract or\notherwise, or (ii) ownership of fifty percent (50%) or more of the\noutstanding shares, or (iii) beneficial ownership of such entity.\n\n\"You\" (or \"Your\") shall mean an individual or Legal Entity\nexercising permissions granted by this License.\n\n\"Source\" form shall mean the preferred form for making modifications,\nincluding but not limited to software source code, documentation\nsource, and configuration files.\n\n\"Object\" form shall mean any form resulting from mechanical\ntransformation or translation of a Source form, including but\nnot limited to compiled object code, generated documentation,\nand conversions to other media types.\n\n\"Work\" shall mean the work of authorship, whether in Source or\nObject form, made available under the License, as indicated by a\ncopyright notice that is included in or attached to the work\n(an example is provided in the Appendix below).\n\n\"Derivative Works\" shall mean any work, whether in Source or Object\nform, that is based on (or derived from) the Work and for which the\neditorial revisions, annotations, elaborations, or other modifications\nrepresent, as a whole, an original work of authorship. For the purposes\nof this License, Derivative Works shall not include works that remain\nseparable from, or merely link (or bind by name) to the interfaces of,\nthe Work and Derivative Works thereof.\n\n\"Contribution\" shall mean any work of authorship, including\nthe original version of the Work and any modifications or additions\nto that Work or Derivative Works thereof, that is intentionally\nsubmitted to Licensor for inclusion in the Work by the copyright owner\nor by an individual or Legal Entity authorized to submit on behalf of\nthe copyright owner. For the purposes of this definition, \"submitted\"\nmeans any form of electronic, verbal, or written communication sent\nto the Licensor or its representatives, including but not limited to\ncommunication on electronic mailing lists, source code control systems,\nand issue tracking systems that are managed by, or on behalf of, the\nLicensor for the purpose of discussing and improving the Work, but\nexcluding communication that is conspicuously marked or otherwise\ndesignated in writing by the copyright owner as \"Not a Contribution.\"\n\n\"Contributor\" shall mean Licensor and any individual or Legal Entity\non behalf of whom a Contribution has been received by Licensor and\nsubsequently incorporated within the Work.\n\n2. Grant of Copyright License. Subject to the terms and conditions of\nthis License, each Contributor hereby grants to You a perpetual,\nworldwide, non-exclusive, no-charge, royalty-free, irrevocable\ncopyright license to reproduce, prepare Derivative Works of,\npublicly display, publicly perform, sublicense, and distribute the\nWork and such Derivative Works in Source or Object form.\n\n3. Grant of Patent License. Subject to the terms and conditions of\nthis License, each Contributor hereby grants to You a perpetual,\nworldwide, non-exclusive, no-charge, royalty-free, irrevocable\n(except as stated in this section) patent license to make, have made,\nuse, offer to sell, sell, import, and otherwise transfer the Work,\nwhere such license applies only to those patent claims licensable\nby such Contributor that are necessarily infringed by their\nContribution(s) alone or by combination of their Contribution(s)\nwith the Work to which such Contribution(s) was submitted. If You\ninstitute patent litigation against any entity (including a\ncross-claim or counterclaim in a lawsuit) alleging that the Work\nor a Contribution incorporated within the Work constitutes direct\nor contributory patent infringement, then any patent licenses\ngranted to You under this License for that Work shall terminate\nas of the date such litigation is filed.\n\n4. Redistribution. You may reproduce and distribute copies of the\nWork or Derivative Works thereof in any medium, with or without\nmodifications, and in Source or Object form, provided that You\nmeet the following conditions:\n\n(a) You must give any other recipients of the Work or\nDerivative Works a copy of this License; and\n\n(b) You must cause any modified files to carry prominent notices\nstating that You changed the files; and\n\n(c) You must retain, in the Source form of any Derivative Works\nthat You distribute, all copyright, patent, trademark, and\nattribution notices from the Source form of the Work,\nexcluding those notices that do not pertain to any part of\nthe Derivative Works; and\n\n(d) If the Work includes a \"NOTICE\" text file as part of its\ndistribution, then any Derivative Works that You distribute must\ninclude a readable copy of the attribution notices contained\nwithin such NOTICE file, excluding those notices that do not\npertain to any part of the Derivative Works, in at least one\nof the following places: within a NOTICE text file distributed\nas part of the Derivative Works; within the Source form or\ndocumentation, if provided along with the Derivative Works; or,\nwithin a display generated by the Derivative Works, if and\nwherever such third-party notices normally appear. The contents\nof the NOTICE file are for informational purposes only and\ndo not modify the License. You may add Your own attribution\nnotices within Derivative Works that You distribute, alongside\nor as an addendum to the NOTICE text from the Work, provided\nthat such additional attribution notices cannot be construed\nas modifying the License.\n\nYou may add Your own copyright statement to Your modifications and\nmay provide additional or different license terms and conditions\nfor use, reproduction, or distribution of Your modifications, or\nfor any such Derivative Works as a whole, provided Your use,\nreproduction, and distribution of the Work otherwise complies with\nthe conditions stated in this License.\n\n5. Submission of Contributions. Unless You explicitly state otherwise,\nany Contribution intentionally submitted for inclusion in the Work\nby You to the Licensor shall be under the terms and conditions of\nthis License, without any additional terms or conditions.\nNotwithstanding the above, nothing herein shall supersede or modify\nthe terms of any separate license agreement you may have executed\nwith Licensor regarding such Contributions.\n\n6. Trademarks. This License does not grant permission to use the trade\nnames, trademarks, service marks, or product names of the Licensor,\nexcept as required for reasonable and customary use in describing the\norigin of the Work and reproducing the content of the NOTICE file.\n\n7. Disclaimer of Warranty. Unless required by applicable law or\nagreed to in writing, Licensor provides the Work (and each\nContributor provides its Contributions) on an \"AS IS\" BASIS,\nWITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or\nimplied, including, without limitation, any warranties or conditions\nof TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A\nPARTICULAR PURPOSE. You are solely responsible for determining the\nappropriateness of using or redistributing the Work and assume any\nrisks associated with Your exercise of permissions under this License.\n\n8. Limitation of Liability. In no event and under no legal theory,\nwhether in tort (including negligence), contract, or otherwise,\nunless required by applicable law (such as deliberate and grossly\nnegligent acts) or agreed to in writing, shall any Contributor be\nliable to You for damages, including any direct, indirect, special,\nincidental, or consequential damages of any character arising as a\nresult of this License or out of the use or inability to use the\nWork (including but not limited to damages for loss of goodwill,\nwork stoppage, computer failure or malfunction, or any and all\nother commercial damages or losses), even if such Contributor\nhas been advised of the possibility of such damages.\n\n9. Accepting Warranty or Additional Liability. While redistributing\nthe Work or Derivative Works thereof, You may choose to offer,\nand charge a fee for, acceptance of support, warranty, indemnity,\nor other liability obligations and/or rights consistent with this\nLicense. However, in accepting such obligations, You may act only\non Your own behalf and on Your sole responsibility, not on behalf\nof any other Contributor, and only if You agree to indemnify,\ndefend, and hold each Contributor harmless for any liability\nincurred by, or claims asserted against, such Contributor by reason\nof your accepting any such warranty or additional liability.\n\nEND OF TERMS AND CONDITIONS\n\nAPPENDIX: How to apply the Apache License to your work.\n\nTo apply the Apache License to your work, attach the following\nboilerplate notice, with the fields enclosed by brackets \"[]\"\nreplaced with your own identifying information. (Don't include\nthe brackets!)  The text should be enclosed in the appropriate\ncomment syntax for the file format. We also recommend that a\nfile or class name and description of purpose be included on the\nsame \"printed page\" as the copyright notice for easier\nidentification within third-party archives.\n\nCopyright 2019 Coveo Solutions Inc.\n\nLicensed under the Apache License, Version 2.0 (the \"License\");\nyou may not use this file except in compliance with the License.\nYou may obtain a copy of the License at\n\nhttp://www.apache.org/licenses/LICENSE-2.0\n\nUnless required by applicable law or agreed to in writing, software\ndistributed under the License is distributed on an \"AS IS\" BASIS,\nWITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.\nSee the License for the specific language governing permissions and\nlimitations under the License.",
});

/**
 * The packages that ship no licence file, each with the copyright holder its own metadata names (author, repository
 * owner). `licence` picks one licence where the package offers a choice or a compound; the native part of a compound
 * (MMKV's BSD core, Skia) is on nativeNotices.ts.
 */
export const CURATED = Object.freeze({
  '@expo/sdk-runtime-versions': { holder: 'Expo', why: 'no LICENSE file; author Expo' },
  '@nodable/entities': { holder: 'Amit Gupta', why: 'no LICENSE file; author' },
  '@react-native/asset-utils': { holder: META, why: 'react-native monorepo package; no LICENSE file in the tarball' },
  '@react-native/babel-plugin-codegen': { holder: META, why: 'react-native monorepo package' },
  '@react-native/babel-preset': { holder: META, why: 'react-native monorepo package' },
  '@react-native/codegen': { holder: META, why: 'react-native monorepo package' },
  '@react-native/community-cli-plugin': { holder: META, why: 'react-native monorepo package' },
  '@react-native/debugger-frontend': { holder: 'The Chromium Authors', why: 'a build of the Chrome DevTools frontend (BSD-3-Clause)' },
  '@react-native/debugger-shell': { holder: META, why: 'react-native monorepo package' },
  '@react-native/dev-middleware': { holder: META, why: 'react-native monorepo package' },
  '@react-native/gradle-plugin': { holder: META, why: 'react-native monorepo package' },
  '@react-native/js-polyfills': { holder: META, why: 'react-native monorepo package' },
  '@react-native/metro-babel-transformer': { holder: META, why: 'react-native monorepo package' },
  '@react-native/metro-config': { holder: META, why: 'react-native monorepo package' },
  '@react-native/normalize-colors': { holder: META, why: 'react-native monorepo package' },
  '@react-native/virtualized-lists': { holder: META, why: 'react-native monorepo package' },
  'ansi-fragments': { holder: 'Paweł Trysła', why: 'no LICENSE file; author' },
  appdirsjs: { holder: 'The appdirsjs authors', why: 'no LICENSE file and no author field' },
  boolbase: { holder: 'Felix Boehm', why: 'no LICENSE file; author' },
  'bplist-parser': { holder: 'Joe Ferner', why: 'no LICENSE file; author' },
  bser: { holder: META, why: 'facebook/watchman package' },
  'fast-base64-decode': { holder: 'Linus Unnebäck', why: 'no LICENSE file; repository LinusU/fast-base64-decode' },
  'fb-dotslash': { holder: META, licence: 'MIT', why: 'facebook/dotslash; offered as MIT OR Apache-2.0, MIT taken' },
  'fb-watchman': { holder: META, why: 'facebook/watchman package' },
  'flow-estree': { holder: META, why: 'Flow Team package' },
  'flow-parser': { holder: META, why: 'Flow Team package' },
  'hermes-compiler': { holder: META, why: 'facebook/hermes package' },
  metro: { holder: META, why: 'metro monorepo package' },
  'metro-babel-transformer': { holder: META, why: 'metro monorepo package' },
  'metro-cache': { holder: META, why: 'metro monorepo package' },
  'metro-cache-key': { holder: META, why: 'metro monorepo package' },
  'metro-config': { holder: META, why: 'metro monorepo package' },
  'metro-core': { holder: META, why: 'metro monorepo package' },
  'metro-file-map': { holder: META, why: 'metro monorepo package' },
  'metro-minify-terser': { holder: META, why: 'metro monorepo package' },
  'metro-resolver': { holder: META, why: 'metro monorepo package' },
  'metro-runtime': { holder: META, why: 'metro monorepo package' },
  'metro-source-map': { holder: META, why: 'metro monorepo package' },
  'metro-symbolicate': { holder: META, why: 'metro monorepo package' },
  'metro-transform-plugins': { holder: META, why: 'metro monorepo package' },
  'metro-transform-worker': { holder: META, why: 'metro monorepo package' },
  ob1: { holder: META, why: 'metro monorepo package' },
  'react-devtools-core': { holder: META, why: 'facebook/react package' },
  'react-native-mmkv': { holder: 'Marc Rousavy', licence: 'MIT', why: 'no LICENSE file; MIT AND BSD-3-Clause: the BSD part is the MMKV core, on the native list' },
  'react-native-skia-android': { holder: 'William Candillon', why: 'prebuilt Skia binaries; Skia itself is on the native list' },
  'react-native-skia-apple-ios': { holder: 'William Candillon', why: 'prebuilt Skia binaries; Skia itself is on the native list' },
  'react-native-skia-apple-macos': { holder: 'William Candillon', why: 'prebuilt Skia binaries; Skia itself is on the native list' },
  'react-native-skia-apple-tvos': { holder: 'William Candillon', why: 'prebuilt Skia binaries; Skia itself is on the native list' },
  'standard-navigation': { holder: 'Satyajit Sahoo', why: 'no LICENSE file; author' },
});

/** Code-point order, never the locale's: the same on every machine. */
const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** LF endings, no BOM, no trailing blanks on a line, no blank lines at either end. */
export function normaliseText(raw) {
  return raw
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/, ''))
    .join('\n')
    .replace(/^\n+/, '')
    .replace(/\n+$/, '');
}

function licenceOf(pkg) {
  const field = pkg.license ?? pkg.licenses;
  if (typeof field === 'string' && field.trim() !== '') return field.trim();
  if (Array.isArray(field)) return field.map((l) => (typeof l === 'string' ? l : l?.type)).filter(Boolean).join(' OR ') || 'UNKNOWN';
  if (field && typeof field === 'object' && typeof field.type === 'string') return field.type;
  return 'UNKNOWN';
}

function nameOf(key) {
  return key.slice(key.lastIndexOf('node_modules/') + 'node_modules/'.length);
}

/** Every licence file a package directory ships, in code-point order, joined by a blank line; null when none. */
function licenceText(dir) {
  const files = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && LICENCE_FILE.test(e.name))
    .map((e) => e.name)
    .sort(byCodePoint);
  if (files.length === 0) return null;
  const text = files.map((f) => normaliseText(fs.readFileSync(path.join(dir, f), 'utf8'))).filter((t) => t !== '').join('\n\n');
  return text === '' ? null : text;
}

function fromTemplate(licence, holder) {
  const template = LICENCE_TEMPLATES[licence];
  if (template === undefined) return null;
  return licence === 'Apache-2.0' ? `Copyright ${holder}\n\n${template}` : template.replace('{holder}', holder);
}

/**
 * The source paths a bundle's source map lists. A plain map carries a top-level `sources`; Metro writes an indexed map
 * (`sections`, each with its own `map.sources`). A map with neither, or one that lists nothing, is refused: reading an
 * absent list as "no narrowing" silently kept every package (ROWS_OWED #81).
 *
 * @param {unknown} map
 * @returns {string[]}
 */
export function sourcesOfMap(map) {
  const m = map !== null && typeof map === 'object' ? /** @type {Record<string, any>} */ (map) : {};
  let sources;
  if (Array.isArray(m.sources)) sources = m.sources;
  else if (Array.isArray(m.sections)) sources = m.sections.flatMap((s) => (s && s.map && Array.isArray(s.map.sources) ? s.map.sources : []));
  else throw new Error('generateNotices: the source map has neither a `sources` list nor indexed `sections`');
  sources = sources.filter((x) => typeof x === 'string');
  if (sources.length === 0) throw new Error('generateNotices: the source map lists no sources');
  return sources;
}

/** True when the lock key's package directory appears in a source path of the bundle's source map. */
function inSources(key, sources) {
  const needle = `${key}/`;
  return sources.some((s) => {
    const p = s.replace(/\\/g, '/');
    return p.startsWith(needle) || p.includes(`/${needle}`);
  });
}

/**
 * The notices of a root's production closure, sorted by name then version. Throws one Error listing every package
 * that has no licence text, or is listed but not installed.
 *
 * @param {{ root: string, sources?: readonly string[] | null, curated?: Readonly<Record<string, { holder: string, why: string, licence?: string }>> }} options
 */
export function collectNotices({ root, sources = null, curated = CURATED }) {
  const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
  const entries = Object.entries(lock.packages ?? {}).filter(([key]) => key.startsWith('node_modules/'));
  entries.sort(([a], [b]) => byCodePoint(a, b));
  const problems = [];
  const seen = new Map();
  for (const [key, entry] of entries) {
    if (entry.dev || entry.link || entry.os || entry.cpu) continue;
    if (sources !== null && !inSources(key, sources)) continue;
    const dir = path.join(root, key);
    if (!fs.existsSync(path.join(dir, 'package.json'))) {
      if (entry.optional || entry.devOptional) continue;
      problems.push(`${key}: listed in package-lock.json but not installed`);
      continue;
    }
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    const name = typeof pkg.name === 'string' ? pkg.name : nameOf(key);
    const version = typeof entry.version === 'string' ? entry.version : String(pkg.version);
    const id = `${name}@${version}`;
    if (seen.has(id)) continue;
    let licence = licenceOf(pkg);
    let text = licenceText(dir);
    let source = 'file';
    if (text === null) {
      const c = Object.prototype.hasOwnProperty.call(curated, name) ? curated[name] : null;
      if (c === null) {
        problems.push(`${id} (${licence}): no licence text, and the curated list does not name it`);
        continue;
      }
      licence = c.licence ?? licence;
      text = fromTemplate(licence, c.holder);
      if (text === null) {
        problems.push(`${id} (${licence}): no licence text, and no template for ${licence}`);
        continue;
      }
      source = 'curated';
    }
    seen.set(id, { name, version, licence, text, source });
  }
  if (problems.length > 0) throw new Error(`generateNotices: ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
  return [...seen.values()].sort((a, b) => byCodePoint(a.name, b.name) || byCodePoint(a.version, b.version));
}

/**
 * The bundled faces (assets/fonts/README.md: Heebo 3.100, Bellefair 1.003), each with its own per-family OFL text
 * (CMP-117). No dropped face (CMP-120): a face file the list does not know stops the run.
 */
export const FONTS = Object.freeze([
  { family: 'Bellefair', version: '1.003', file: 'OFL-Bellefair.txt' },
  { family: 'Heebo', version: '3.100', file: 'OFL-Heebo.txt' },
]);
const FONT_FILE = /\.(?:ttf|otf)$/i;

/** One notice per bundled family, sorted; [] when the root bundles no font directory. */
export function collectFonts({ root }) {
  const dir = path.join(root, 'assets/fonts');
  if (!fs.existsSync(dir)) return [];
  const faces = fs.readdirSync(dir).filter((f) => FONT_FILE.test(f)).sort(byCodePoint);
  const problems = [];
  const used = new Set();
  for (const face of faces) {
    const font = FONTS.find((f) => face.startsWith(`${f.family}-`));
    if (font === undefined) problems.push(`${face}: a bundled face no font notice names`);
    else used.add(font.family);
  }
  const notices = [];
  for (const font of FONTS) {
    if (!used.has(font.family)) continue;
    const file = path.join(dir, font.file);
    if (!fs.existsSync(file)) {
      problems.push(`${font.family}: bundled with no ${font.file} of its own`);
      continue;
    }
    notices.push({ name: font.family, version: font.version, licence: 'OFL-1.1', text: normaliseText(fs.readFileSync(file, 'utf8')), source: 'file' });
  }
  if (problems.length > 0) throw new Error(`generateNotices: ${problems.length} font problem(s):\n  ${problems.join('\n  ')}`);
  return notices.sort((a, b) => byCodePoint(a.name, b.name));
}

/** The TypeScript module for sorted package and font notice lists: each distinct text once, by index. */
export function renderNotices(notices, fonts = []) {
  const texts = [];
  const index = new Map();
  const row = (n) => {
    if (!index.has(n.text)) {
      index.set(n.text, texts.length);
      texts.push(n.text);
    }
    return `  { name: ${JSON.stringify(n.name)}, version: ${JSON.stringify(n.version)}, licence: ${JSON.stringify(n.licence)}, text: ${index.get(n.text)}, curated: ${n.source === 'curated'} },`;
  };
  const fontRows = fonts.map(row);
  const rows = notices.map(row);
  const templates = Object.keys(LICENCE_TEMPLATES)
    .sort(byCodePoint)
    .map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(LICENCE_TEMPLATES[k])},`);
  return [
    '// GENERATED by scripts/licences/generateNotices.mjs from package-lock.json and the licence files the installed',
    '// packages ship (B3 P14 charter §2 C-P14-1). Never edit by hand: run `node scripts/licences/generateNotices.mjs`',
    '// after any dependency change; its test fails while this file is not its output.',
    '',
    '/** One package or font in the app: `text` indexes NOTICE_TEXTS; `curated` marks a text filled from a template. */',
    'export interface PackageNotice {',
    '  readonly name: string;',
    '  readonly version: string;',
    '  readonly licence: string;',
    '  readonly text: number;',
    '  readonly curated: boolean;',
    '}',
    '',
    `/** ${fonts.length} bundled font families, each with its own OFL text (CMP-117). */`,
    'export const FONT_NOTICES: readonly PackageNotice[] = [',
    ...fontRows,
    '];',
    '',
    `/** ${notices.length} packages, by name then version. */`,
    'export const PACKAGE_NOTICES: readonly PackageNotice[] = [',
    ...rows,
    '];',
    '',
    `/** ${texts.length} distinct licence texts. */`,
    'export const NOTICE_TEXTS: readonly string[] = [',
    ...texts.map((t) => `  ${JSON.stringify(t)},`),
    '];',
    '',
    '/** The canonical texts by SPDX id ({holder} is the copyright line), which the native list cites. */',
    'export const LICENCE_TEMPLATES: Readonly<Record<string, string>> = {',
    ...templates,
    '};',
    '',
  ].join('\n');
}

export function generateNotices(options) {
  return renderNotices(collectNotices(options), collectFonts(options));
}

function main(argv) {
  const arg = (flag) => {
    const i = argv.indexOf(flag);
    return i === -1 ? null : argv[i + 1];
  };
  const root = path.resolve(arg('--root') ?? path.join(path.dirname(process.argv[1]), '../..'));
  const mapPath = arg('--sources');
  let sources = null;
  try {
    if (mapPath !== null) sources = sourcesOfMap(JSON.parse(fs.readFileSync(mapPath, 'utf8')));
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    return 2;
  }
  let out;
  try {
    out = generateNotices({ root, sources });
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    return 2;
  }
  const file = path.join(root, OUT);
  if (argv.includes('--check')) {
    const now = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : null;
    if (now !== out) {
      process.stderr.write(`generateNotices: ${OUT} is not the generator's output; run node scripts/licences/generateNotices.mjs\n`);
      return 1;
    }
    process.stdout.write(`generateNotices: ${OUT} is up to date\n`);
    return 0;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, out);
  process.stdout.write(`generateNotices: wrote ${OUT}\n`);
  return 0;
}

if (process.argv[1] && /generateNotices\.mjs$/.test(process.argv[1])) {
  process.exitCode = main(process.argv.slice(2));
}
