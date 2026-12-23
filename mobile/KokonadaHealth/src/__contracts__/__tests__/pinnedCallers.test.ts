/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';
import { DEAD_LIST } from '../deadList';
import { pinFailures, scanPinnedExports } from '../../testing/guards/pinnedCallers';
import { APP_ROOT } from '../../testing/guards/productionImports';
import { isTestFile, moduleSpecifiers, readSource } from '../../testing/guards/sourceFiles';
import { loadTsConfig } from '../../testing/guards/tsProgram';

// QA-116 (Stage 0 Q1b): every production function a test pins has a production caller, or sits on the
// dead list with the TASKS row that schedules its removal. The list only shrinks: an entry whose export
// gained a caller, or that no test pins any more, fails until it is removed.

const TIMEOUT = 60_000;
const DEAD_LIST_FILE = path.join(APP_ROOT, 'src/__contracts__/deadList.ts');
const TASKS = path.resolve(APP_ROOT, '../../TASKS.md');

// The dead list's ceiling: it may shrink freely, and grows only by editing this number on purpose, in
// the PR that adds the entry and its row (13: RA-1 of #292's audit added useRealtimeFieldClock and advanceFieldTime;
// 137: #234 listed design v2's 126 uncalled pins under UI-294 and UI-295 and removed OPS-437's two, which the dev
// preview now calls; 220: own:v2-foundations listed the hero components', the F10 parts', copy port's and typeface's 84 uncalled
// pins under UI-329 and UI-330 and removed srgbToOklab, which fieldLaw.ts now calls; 225: #320 listed the five uncalled
// v2 auth exports under MB-227; 229: #328 listed P1's two leaf hooks and their two contexts under UI-360; 244: own:v2-f10-b1-controls
// listed the F10 controls lane's 15 uncalled pins under UI-370; 259: own:v2-f10-b1-chrome (#329), stacked on #326's 244, listed
// the chrome-and-legal lane's 15 uncalled pins under UI-410; 260: #337 listed C8's createAccountOnboarding under MB-310; 263: #336 listed the B2
// playback contracts' three uncalled pins, coverFailureCommand, createMoreLikeThis and openSpotifyStoreListingAlone, under
// MB-301, until the PlaybackPort adapters call them; 282: own:v2-f10-b2 (#333) listed the B2 lane's 19 uncalled pins under UI-450:
// its fifteen components and attributionGeometry, formatClock, progressFraction and toggleTravel; 283: #332 listed C2's two
// uncalled ignition exports, startAppLocalFirst under MB-290 and completeSignIn under MB-291, and removed getSessionUid,
// which prodBootstrap now calls; 284: #338 listed C-P3-4's parsePlaylistReady under MB-322; 293: #342 listed the B3
// lane's 9 uncalled pins under UI-520: ConsentChoicePair, ConsentDocument, PreviewMarker, ScrollCue, moreBelow, Dialog,
// MarkChip, MomentMark and Skeleton; 313: #376 listed the 20 uncalled src/native seam facades under MB-401; 407:
// own:bp-t1-tokens-components listed the Pebble & Glass layer's 94 uncalled pins under UI-700, until the screens adopt
// src/design/pg; 411: #381 (track 5) listed `isSupported` in appLock, background, outbox and secure under MB-382, and
// Outbox.setSignedIn and forgetAccount under MB-383, while the integration dropped summarizeSleep (deleted by track 5)
// and Strap.associations (bleHeartRate calls it now); 462: own:bp-t2-screens-state listed the v3 app's 51 uncalled pins
// under MB-410, lab-only until the cutover mounts PebbleApp; lane A's device layer listed its 4 adapters under MB-416 (its
// src/native calls are already listed under MB-401); lane B listed its 18 account screens, ports and helpers under MB-416); 485: round 3 of #381 listed Outbox.takeUnreadable under MB-428 until the app calls it, RA-17); 491: the integration listed track 6's six uncalled account exports under MB-436); 492: round 3 of #377 listed qaAt under UI-700; 414: the tester entry mounts the v3 app, so its 78 now-called pins left the list); 345: bp-surface puts the v3 app on the Pebble & Glass surface, so its 69 now-called
// pins (64 under UI-700, 5 under UI-295 and UI-329) left the list; 348: MB-491 took the text box off the v2 Generate screen
// (the typed words shape nothing and never leave the phone), so `PromptBox`, `finalizePrompt` and `setTextPrompt` are pinned by
// tests and called by no shipped file until UI-739 deletes them with those tests.
const DEAD_LIST_CEILING = 348;
// A floor under the pin count, near the 212 measured on 2026-11-18 (after the class and require() pins
// were counted): a scan that silently loses most of its pins fails here, not just a scan over nothing.
const PINNED_FLOOR = 200;

// The tsconfig's own reach: every .ts/.tsx under the app outside node_modules and Pods (its excludes).
// walkSources is not used here: it also skips every directory named ios, android or build (OPS-439).
const SKIP = new Set(['node_modules', 'Pods', '.git', '.gradle']);
function tsTestFilesOnDisk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink() || SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) tsTestFilesOnDisk(full, out);
    else if (entry.isFile() && /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts') && isTestFile(full)) out.push(full);
  }
  return out;
}

/** The row's own line and its indented sub-lines, or undefined when the row is not open. */
function openRowBlock(tasks: string, row: string): string | undefined {
  const lines = tasks.split('\n');
  const start = lines.findIndex((l) => l.startsWith(`- [ ] \`${row}\``));
  if (start < 0) return undefined;
  let end = start + 1;
  while (end < lines.length && lines[end].startsWith('  ')) end++;
  return lines.slice(start, end).join('\n');
}

describe('QA-116 · the dead list', () => {
  it('is data only: it imports nothing', () => {
    expect(moduleSpecifiers(readSource(DEAD_LIST_FILE), DEAD_LIST_FILE)).toEqual([]);
  });

  it('cites, for every entry, an open TASKS.md row that names the export in backticks', () => {
    const tasks = fs.readFileSync(TASKS, 'utf8');
    expect(DEAD_LIST.length).toBeGreaterThan(0);
    for (const entry of DEAD_LIST) {
      expect(entry.row).toMatch(/^[A-Z]+-\d+$/);
      const block = openRowBlock(tasks, entry.row);
      expect({ entry: `${entry.file}#${entry.name}`, open: block !== undefined, names: !!block?.includes(`\`${entry.name}\``) })
        .toEqual({ entry: `${entry.file}#${entry.name}`, open: true, names: true });
    }
  });

  it(`never grows past its ceiling of ${DEAD_LIST_CEILING} without an edit here`, () => {
    expect(DEAD_LIST.length).toBeLessThanOrEqual(DEAD_LIST_CEILING);
  });
});

describe('QA-116 · every pinned production export has a production caller', () => {
  it('0 pinned exports without a caller outside the dead list', () => {
    const scan = scanPinnedExports(loadTsConfig());
    const onDisk = tsTestFilesOnDisk(APP_ROOT).length;
    console.log(`QA-116: ${scan.pinned.length} pinned callable exports over ${scan.testFiles} test files (${onDisk} on disk), `
      + `${scan.productionFiles} production files, ${scan.releaseFiles} in the release closure; `
      + `dead list: ${DEAD_LIST.map((e) => `${e.file}#${e.name} (${e.row})`).join(', ')}`);
    expect(scan.testFiles).toBe(onDisk);
    expect(scan.pinned.length).toBeGreaterThanOrEqual(PINNED_FLOOR);
    expect(pinFailures(scan, DEAD_LIST)).toEqual([]);
  }, TIMEOUT);
});
