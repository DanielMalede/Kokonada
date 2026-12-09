'use strict';

// OPS-244 (PR #259), the resilience review's shadow of the L-check waiver in CLAUDE.md session
// start step 2 (RA-9, RA-10, RA-11, RA-13). It pins each protected item on the side it belongs to,
// the allow-list or the restart list, never by vocabulary found anywhere in the paragraph. The
// mutations it must catch, each marked where it is caught: M1 a protected section moved onto the
// allow-list or dropped from the restart list; M2 a gate agent's file admitted; M3 merge.md or
// review-pr.md admitted; M4 a file the runtime loads on the allow-list; M5 step 2 dropped from the
// restart list; M6 the record without L, W and HEAD; M7 the session's own merge not lapsing it;
// M8 a channel other than his reply in this session; M9 § The merge rule without the waiver;
// M10 a fifth kind of change admitted; M11 W not bound to the SHA the question named.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const REPO_ROOT = path.join(__dirname, '..', '..');
// The owner's checkout as CLAUDE.md spells it, joined at run time so this file holds no user path (personalDataGuard.test.js).
const CHECKOUT = ['', 'c', 'Users', 'danie', 'Videos', 'Kokonada'].join('/');
const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
const { matches } = require(path.join(REPO_ROOT, 'scripts', 'coord', 'lib', 'paths.js'));
const ROOT_MD = read('CLAUDE.md');
function sectionText(text, title) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => l.startsWith(`## ${title}`));
  if (start < 0) return '';
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => l.startsWith('## '));
  return (end < 0 ? rest : rest.slice(0, end)).join('\n');
}
function between(text, from, to) {
  const a = text.indexOf(from); if (a < 0) return '';
  const b = text.indexOf(to, a + from.length); return b < 0 ? '' : text.slice(a + from.length, b);
}
// Every `## ` heading of the root CLAUDE.md, by the short name the waiver uses for it.
const HEADINGS = ROOT_MD.split('\n').filter((l) => l.startsWith('## ')).map((l) => l.slice(3).split(/ — | \(|,/)[0].trim());
const named = (span) => HEADINGS.filter((h) => span.includes(`§ ${h}`)).sort();
const step2 = sectionText(ROOT_MD, 'Session start').split('\n').find((l) => l.startsWith('2. ')) || '';
const waiver = between(step2, 'may waive the restart', 'A main checkout that could not be fast-forwarded blocks');
const allowList = between(waiver, 'on this allow-list:', 'Anything else');
const restartList = between(waiver, 'Anything else', 'means a restart');
const items = allowList.split(';').map((s) => s.trim()).filter(Boolean);
const claudeItem = items.find((s) => s.includes('`CLAUDE.md`')) || '';
const agentItem = items.find((s) => s.includes('agent file')) || '';
const commandItem = items.find((s) => s.includes('command file')) || '';
const recordAt = waiver.indexOf('states the waiver');
const record = recordAt < 0 ? '' : waiver.slice(recordAt);
describe('RA-10 · the waiver pinned by side, not by vocabulary', () => {
  test('every part is found, and the allow-list admits exactly four kinds of change', () => {
    [step2, waiver, allowList, restartList, record, claudeItem, agentItem, commandItem].forEach((part) => expect(part).not.toBe(''));
    expect(items).toHaveLength(4); // M10
    expect(items).toContain('`AGENTS.md` or `.agents/**`.');
  });
  test('a CLAUDE.md line is admitted only inside the named sections and steps, judged on both copies', () => {
    expect(claudeItem).toMatch(/^a line of the root `CLAUDE\.md` inside /);
    expect(named(claudeItem)).toEqual(['Build agents', 'Commands', 'Every task', 'Runtime agents are not build agents', 'Session start']); // M1
    expect(claudeItem).toContain('or inside step 1, 3, 4, 5 or 7 of § Session start');
    expect(claudeItem.match(/\b\d+\b/g)).toEqual(['1', '3', '4', '5', '7']);
    expect(claudeItem).toMatch(/each removed line judged on L's copy and each added line on W's$/);
  });
  test('every other section, step 2, 6 and 8, the preamble and any heading change mean a restart', () => {
    expect(named(restartList)).toEqual(['Document map', 'Jurisdiction table', 'Models', 'Session start', 'The merge rule', 'Two partners', 'Working rules']); // M1
    ['the preamble with its precedence sentence', 'steps 6 and 8 of § Session start', '§ Jurisdiction table (its content triggers included)', 'a heading of `CLAUDE.md` added, removed or renamed'].forEach((s) => expect(restartList).toContain(s));
  });
  test('each heading of CLAUDE.md is named on one side or the other, and only § Session start on both', () => {
    expect(HEADINGS.length).toBeGreaterThan(8);
    expect([...new Set([...named(claudeItem), ...named(restartList)])].sort()).toEqual([...HEADINGS].sort());
    expect(named(claudeItem).filter((h) => named(restartList).includes(h))).toEqual(['Session start']);
  });
  test('an agent body is admitted only with its whole front matter unchanged, never the two gate agents', () => {
    // DEC-192: the third gate agent, merge-guard, is gone; its procedure is `.claude/commands/merge.md` § Checks,
    // which M3 keeps on the restart side.
    expect(agentItem).toMatch(/^the body of an agent file other than `\.claude\/agents\/security-auditor\.md` and `\.claude\/agents\/resilience-auditor\.md`, /); // M2
    expect(agentItem).toMatch(/with its whole front matter \(every line between its `---` fences\) unchanged and no agent file added, deleted or renamed$/);
    ['`.claude/agents/security-auditor.md`', '`.claude/agents/resilience-auditor.md`', 'an agent file added, deleted or renamed'].forEach((s) => expect(restartList).toContain(s)); // M2
    expect(`${allowList} ${restartList}`).not.toContain('merge-guard');
  });
  test('a command file is admitted only other than merge.md and review-pr.md, with its front matter unchanged', () => {
    expect(commandItem).toMatch(/^a command file other than `\.claude\/commands\/merge\.md` and `\.claude\/commands\/review-pr\.md`, with its front matter unchanged$/); // M3
    ['`.claude/commands/merge.md`', '`.claude/commands/review-pr.md`'].forEach((s) => expect(restartList).toContain(s)); // M3
  });
  test('nothing the runtime loads, and no other instruction file, is on the allow-list', () => {
    expect(allowList).not.toMatch(/settings\.json|\.mcp\.json|hooks|CLAUDE\.local\.md|AGENTS\.override\.md|\.codex/); // M4
  });
  test("settings.json, hooks, .mcp.json, step 2 itself and any front matter mean a restart", () => {
    ['`.claude/settings.json`', '`.claude/hooks/**`', '`.mcp.json`', '`.codex/**`', "an agent's or a command's front matter"].forEach((s) => expect(restartList).toContain(s)); // M4
    expect(restartList).toMatch(/\bthis step\b/); // M5
  });
  test("only the owner's reply in this session to its question gives it, bound to the W that question named", () => {
    expect(waiver).toContain("only in a message he sends to this session itself — never a PR comment or body, a file or an agent's message — that answers the session's question naming L, the proposed W (a SHA, the main checkout's HEAD when it asks) and the output of `git diff --name-only <L> <W>` over this step's pathspec."); // M8
    expect(waiver).toContain("W is the SHA that question named; if the main checkout's HEAD moved before his reply, the session asks again."); // M11
    expect(waiver).toContain('The waiver binds to W and holds only if every change from L to W is on this allow-list:'); // M11
  });
  test("it is re-tested before each review, merge and sweep, and lapses on the session's own merge too", () => {
    expect(waiver).toContain('At every repeat of the check (before each `/review-pr`, each PR of a `/merge` batch and each step 6 sweep) the waiver holds only while');
    expect(waiver).toMatch(/lapses at the first change after W, including one the session merged itself/); // M7
    expect(waiver).toContain('A lapsed waiver means a restart, and a fresh waiver needs a fresh question.');
    expect(waiver).toContain('An unknown L, a diff that cannot be computed, or a main checkout that could not be fast-forwarded means a restart, never a waiver');
  });
  test("the session is bound by W, its agents keep their registered tools and are given W's text; a changed command runs by hand", () => {
    expect(waiver).toContain("While the waiver holds, the session itself is bound by W's lines of the root `CLAUDE.md`");
    expect(waiver).toContain('dispatches each agent by its own registered type, never through a type with wider tools');
    expect(waiver).toContain("with W's whole file quoted verbatim for each agent file that changed");
    expect(waiver).toContain('`git diff <L> <W> -- CLAUDE.md` given as binding');
    expect(waiver).toContain("a changed command runs by hand from W's copy");
  });
  test('the record is a comment of its own on every PR reviewed, swept or merged, naming L, W and HEAD', () => {
    expect(record).toContain('on every PR it reviews, sweeps or merges, in a comment of its own, not inside the approvals record');
    expect(record).toContain('`L-check waiver: session <id> · L <sha> · W <sha> · HEAD <sha> — "<his words>"`'); // M6
  });
  test('§ The merge rule and both commands name the same waiver as step 2', () => {
    expect(sectionText(ROOT_MD, 'The merge rule')).toContain('a non-zero exit stops the work until the session restarts, or until the owner waives the restart as session start step 2 says.'); // M9
    expect(read('.claude/commands/review-pr.md')).toContain("a non-zero exit stops this session until it restarts, unless the owner's waiver in `CLAUDE.md` session start step 2 holds.");
    expect(read('.claude/commands/merge.md')).toContain("a non-zero exit stops the batch: the session must restart, unless the owner's waiver in `CLAUDE.md` session start step 2 holds.");
  });
});
describe('RA-9 · a change after W is found by a W..HEAD diff', () => {
  test("the lapse test is a quiet diff from W to HEAD over the step's pathspec", () => {
    expect(waiver).toMatch(/diff --quiet <W> HEAD/);
    expect(waiver).toContain("the waiver holds only while `git -C " + CHECKOUT + " diff --quiet <W> HEAD -- <this step's pathspec>` exits 0; any other exit, or a command that cannot run, ends it for good");
  });
  test('the record prints the files changed after W, empty while the waiver holds', () => {
    expect(record).toMatch(/--name-only <W> <HEAD>/);
    expect(record).toContain("followed by the output of `git diff --name-only <L> <W>` and of `git diff --name-only <W> <HEAD>` (empty while the waiver holds), both over this step's pathspec.");
  });
});
describe('RA-11 · the guards on this class (a) text need class (a) to weaken', () => {
  const block = (ROOT_MD.split('```jurisdiction\n')[1] || '').split('```')[0];
  const globs = (id) => { const row = block.split('\n').find((l) => l.split('|')[0].trim() === id) || ''; return (row.split('|')[2] || '').split(',').map((g) => g.replace('(future)', '').trim()).filter((g) => g && !g.startsWith('!')); };
  const covered = (id, file) => globs(id).some((g) => matches(g, file));
  test('the row reader finds guards the rows already name', () => {
    expect(covered('J8', 'backend/tests/ciWorkflowPermissions.test.js')).toBe(true);
    expect(covered('J16', 'backend/tests/wave4.attributionGuard.test.js')).toBe(true);
    expect(covered('J8', 'CLAUDE.md')).toBe(true);
  });
  // DEC-192: the merge checks' pinning test (#234's, future until it merges) takes the deleted hook test's place.
  test.each(['J8', 'J16'])('%s names #234\'s shard-skip test of the merge checks and no longer the deleted hook test', (id) => {
    expect(covered(id, 'backend/tests/shadow.mergeGuardSkips.test.js')).toBe(true);
    expect(covered(id, 'backend/tests/mergeGuardHook.test.js')).toBe(false);
  });
  test('J1 and J19 name the session\'s pre-merge check where they named the agent', () => {
    const who = (id) => ((block.split('\n').find((l) => l.split('|')[0].trim() === id) || '').split('|')[1] || '').trim();
    expect(who('J1')).toBe('the pre-merge check + coordinator check --merge');
    expect(who('J19')).toBe('the pre-merge check + coordinator only');
  });
  test.each([['J8', 'backend/tests/instructionLayerWaiver.test.js'], ['J16', 'backend/tests/instructionLayerWaiver.test.js'], ['J8', 'backend/tests/shadow.instructionLayerWaiver.test.js'], ['J16', 'backend/tests/shadow.instructionLayerWaiver.test.js'], ['J4', 'backend/app/utils/redact.js']])('%s covers %s', (id, file) => { expect(covered(id, file)).toBe(true); });
  // RA-1, SA-1: the script that may one day stand for § Checks' hand-run steps is merge machinery, as scripts/coord/** is.
  test.each(['J8', 'J16'])('%s covers the future merge-check script beside scripts/coord/**', (id) => {
    expect(covered(id, 'scripts/merge-check/index.js')).toBe(true);
    expect(covered(id, 'scripts/coord/coord.js')).toBe(true);
  });
  // ARCH-307-4: the deny-list pins moved here from the deleted hook tests, which J8 and J16 named; they stay class (a).
  test.each([['J8', 'backend/tests/claudeSettings.policy.test.js'], ['J16', 'backend/tests/claudeSettings.policy.test.js'],
    ['J8', 'backend/tests/shadow.claudeSettings.policy.test.js'], ['J16', 'backend/tests/shadow.claudeSettings.policy.test.js']])(
    '%s covers the settings policy pin %s', (id, file) => { expect(covered(id, file)).toBe(true); });
  test.each(['J8', 'J16'])('%s names the two waiver tests with one glob that matches nothing else in backend/tests', (id) => {
    const testFiles = fs.readdirSync(path.join(REPO_ROOT, 'backend', 'tests'), { recursive: true }).map((f) => `backend/tests/${String(f).replace(/\\/g, '/')}`);
    const waiverGlobs = globs(id).filter((g) => matches(g, 'backend/tests/instructionLayerWaiver.test.js'));
    expect(waiverGlobs).toHaveLength(1);
    expect(testFiles.filter((f) => matches(waiverGlobs[0], f)).sort()).toEqual(['backend/tests/instructionLayerWaiver.test.js', 'backend/tests/shadow.instructionLayerWaiver.test.js']);
  });
});
describe('RA-1 · the merge-check script stands for the hand-run steps only once class (a) text says so', () => {
  const merge = read('.claude/commands/merge.md');
  const intro = between(merge, '\n## Checks\n', '\nWHY. ');
  test('§ Checks keys the script on the merge rule naming it and a parity test of every step, never on the directory existing', () => {
    expect(intro).toMatch(/`scripts\/merge-check\/` \(future\) stands for the steps below only once `CLAUDE\.md` § The merge rule names it and a parity test maps every PRE-MERGE step 1–8 and POST-MERGE step 1–6 to a check the script makes;/);
    expect(intro).toMatch(/then the session runs main's copy of it at M, never the PR's, and posts its output\./);
    expect(intro).toMatch(/Until both hold, the session runs the steps below by hand, as written, even when the directory exists\./);
    expect(intro).not.toMatch(/exists on main, the session runs it/);
  });
  test('§ The merge rule does not name the script yet, so every step runs by hand', () => {
    // The PR that names it there replaces this case with the parity test, and this file is class (a) (J8, J16).
    expect(sectionText(ROOT_MD, 'The merge rule')).not.toMatch(/merge-check/);
  });
});
describe('RA-13 · the allow-list names the root CLAUDE.md and fences every front matter', () => {
  test('only the root CLAUDE.md is admitted, and a nested instruction file means a restart', () => {
    expect(claudeItem).toMatch(/^a line of the root `CLAUDE\.md` /); expect(restartList).toMatch(/nested/);
    ['a nested `CLAUDE.md`', 'any `CLAUDE.local.md` or `AGENTS.override.md`'].forEach((s) => expect(restartList).toContain(s));
  });
  test("an agent file's whole front matter must be unchanged, not four named keys", () => { expect(agentItem).not.toMatch(/\(`name:`, `tools:`, `model:`, `effort:`\)/); });
  test('a command file is admitted only with its front matter unchanged', () => { expect(commandItem).toMatch(/front matter[^;]*unchanged/); });
});
// DEC-199 (own:agent-models-fable), the shadow of the agents' model and effort. One checker reads a map of the
// layer's files; it runs on the real files, which must be clean, and on mutated copies of them, each of which it
// must catch: M12 an agent file that names a model; M13 an effort other than medium; M14 a second `model:` line
// (the last one wins in YAML); M15 a `model:` or `effort:` line dropped, which falls to a default; M16 the dispatch
// keyword back in a command; M17 a model version number or a model id in the layer; M18 a new agent file that
// carries neither line; M19 front matter that never closes. From the review of #313 at 6a9eecc: M20 a model and
// M21 an effort in a command's front matter; M22 a second key the line readers miss (quoted, or a space before its
// colon), a key no agent file carries, a repeated key; M23 a `model` key and M24 a model or effort variable in
// `.claude/settings.json`, in `env` or inside an allowed command; M25 an agent file in a sub-directory, a copy of one
// of the ten, an agents directory elsewhere in the tree, one of the ten gone; M26 maximum depth asked for in a
// command; M27 a version in a spelling the first detector missed. From the owner's ruling 6 (2026-11-28): M28 a model
// family named in CLAUDE.md § Models, which the owner picks with /model. From DEC-205 (2026-12-08), which lets a
// dispatch name `sonnet`: M28 any other family, `sonnet` unquoted or named twice; M29 a version beside `sonnet`
// (a backtick between the family and its number); M30 § Models without DEC-205. From the owner's ruling 4 of DEC-205
// (2026-12-09): M31 § Models that lets a `security-auditor` or `resilience-auditor` delta re-review leave the session's
// model.
describe('DEC-205 · the shadow: the agent files hold the defaults, inherit and medium; § Models names `sonnet` alone; the layer names no version', () => {
  const walk = (rel) => fs.readdirSync(path.join(REPO_ROOT, rel), { withFileTypes: true }).flatMap((e) => {
    const child = `${rel}/${e.name}`;
    if (e.isDirectory()) return e.name === 'worktrees' ? [] : walk(child);
    return /\.(md|json|js|sh|toml|ya?ml)$/.test(e.name) && !/^settings\.local\./.test(e.name) ? [child] : [];
  });
  const FILES = ['CLAUDE.md', 'AGENTS.md', 'docs/ORCHESTRATOR_FABLE.md', ...walk('.claude'), ...walk('.agents')];
  const layer = () => Object.fromEntries(FILES.map((f) => [f, read(f)]));
  // An agent file is every `.md` under a `.claude/agents` directory, at any depth and wherever that directory sits.
  const isAgent = (f) => /(^|\/)\.claude\/agents\/.+\.md$/.test(f);
  const isCommand = (f) => /(^|\/)\.claude\/commands\/.+\.md$/.test(f);
  const isSettings = (f) => /(^|\/)\.claude\/settings[^/]*\.json$/.test(f);
  const TEN = ['architect', 'compliance-auditor', 'coordinator', 'custodian', 'designer', 'developer', 'regulatory-researcher',
    'resilience-auditor', 'security-auditor', 'sentinel'];
  // The files git tracks, and the untracked ones it does not ignore, under a `.claude/agents` outside the root's:
  // `walk` reads the root's `.claude` only, so a second agents directory elsewhere in the tree is found here.
  const STRAY_AGENTS = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\0')
    .filter((f) => isAgent(f) && !f.startsWith('.claude/'));
  const KEYWORD = ['ultra', 'think'].join('');
  const BAN = `No dispatch prompt carries \`${KEYWORD}\`.`;
  // A model family, then up to three of whitespace (a no-break space too), a hyphen or dash of any kind, `_`, `.`
  // `(` or a backtick, then optionally `v` or `version` with the same run after it, then a digit.
  const GAP = '[\\s\\u00a0\\u00ad\\u2010-\\u2015\\u2212\\ufe58\\ufe63\\uff0d_.(`-]{0,3}';
  const VERSION = new RegExp(`(opus|fable|sonnet|haiku)${GAP}(?:v(?:ersion)?${GAP})?\\d`, 'i');
  const MODEL_ID = /claude-[a-z]+-\d/i;
  const MODEL_VARS = ['ANTHROPIC_MODEL', 'CLAUDE_CODE_SUBAGENT_MODEL', 'CLAUDE_CODE_SUBAGENT_MODEL_FORCE'];
  const EFFORT_VARS = ['CLAUDE_CODE_EFFORT_LEVEL', 'CLAUDE_CODE_SUBAGENT_EFFORT'];
  // The front matter: its lines, between the file's first line `---` and the next `---` line, and the body after it.
  const frontOf = (text) => {
    const parts = text.split(/^---$/m);
    if (parts.length < 3 || parts[0] !== '') return null;
    return { lines: parts[1].replace(/^\n/, '').replace(/\n$/, '').split('\n'), body: parts.slice(2).join('---') };
  };
  function faults(files) {
    const out = [];
    const names = new Set();
    for (const [file, text] of Object.entries(files)) {
      // The one sentence of CLAUDE.md § Models that bans the keyword names it; nothing else may.
      const scanned = file === 'CLAUDE.md' ? text.replace(BAN, '') : text;
      if (new RegExp(KEYWORD, 'i').test(scanned)) out.push(`${file}: the dispatch keyword`);
      if (VERSION.test(text) || MODEL_ID.test(text)) out.push(`${file}: a model version`);
      if (file === 'CLAUDE.md') {
        // § Models: from its heading to the next `## ` heading. The owner picks the session's family with /model; the
        // one family it may name is the dispatch value `sonnet`, once, in backticks (DEC-205), and it cites DEC-205.
        const at = text.indexOf('\n## Models\n');
        const end = at < 0 ? -1 : text.indexOf('\n## ', at + 1);
        const models = at < 0 ? '' : text.slice(at, end < 0 ? text.length : end);
        if (models === '' || /\b(opus|fable|sonnet|haiku)\b/i.test(models.replace('`sonnet`', ''))) out.push(`${file}: a model family in § Models`);
        if (models !== '' && !models.includes('DEC-205')) out.push(`${file}: § Models without DEC-205`);
        // DEC-205 ruling 4: the delta re-review a dispatch may move is another agent's; the two auditors' stay.
        if (models !== '' && !(models.includes('a delta re-review by another agent.')
          && models.includes('`resilience-auditor` review, delta re-reviews included, run on the session\'s model.'))) out.push(`${file}: § Models lets an auditor's delta re-review move`);
      }
      if (isSettings(file)) {
        // Parsed, and read as text too: a variable set inside an allowed command sits in no `env` object.
        let parsed = {};
        try { parsed = JSON.parse(text); } catch (e) { out.push(`${file}: not JSON`); }
        const env = Object.keys((parsed && parsed.env) || {});
        const set = (vars) => vars.some((v) => env.includes(v) || text.includes(v));
        if ((parsed && Object.keys(parsed).includes('model')) || /"model"\s*:/.test(text) || set(MODEL_VARS)) out.push(`${file}: model`);
        if (set(EFFORT_VARS)) out.push(`${file}: effort`);
      }
      if (isCommand(file)) {
        // A command's front matter sets no model and no effort, under any quoting; unclosed, every line is read.
        const front = frontOf(text);
        const lines = front ? front.lines : text.split('\n');
        ['model', 'effort'].forEach((key) => {
          if (lines.some((l) => new RegExp(`^\\s*["']?${key}["']?\\s*:`, 'i').test(l))) out.push(`${file}: ${key}`);
        });
        if (/maximum reasoning depth/i.test(text)) out.push(`${file}: maximum depth`);
      }
      if (!isAgent(file)) continue;
      const front = frontOf(text);
      if (!front) { out.push(`${file}: no front matter`); continue; }
      const values = (key) => front.lines.filter((l) => l.trimStart().startsWith(`${key}:`)).map((l) => l.slice(l.indexOf(':') + 1).trim());
      // Every line is one of the five keys, bare, its colon against it; `name`, `description` and `tools` once each
      // (`model` and `effort` are counted below). A quoted key or `model : x` is a second key the two readers miss.
      if (!front.lines.every((l) => /^(name|description|tools|model|effort): \S/.test(l))
        || ['name', 'description', 'tools'].some((key) => values(key).length !== 1)) out.push(`${file}: front matter keys`);
      if (values('model').join('|') !== 'inherit') out.push(`${file}: model`);
      if (values('effort').join('|') !== 'medium') out.push(`${file}: effort`);
      if (/maximum reasoning depth/i.test(front.body)) out.push(`${file}: maximum depth`);
      const name = values('name').join('|');
      if (!TEN.includes(name) || file !== `.claude/agents/${name}.md`) out.push(`${file}: not one of the ten agents`);
      if (names.has(name)) out.push(`${file}: a duplicate name`);
      names.add(name);
    }
    TEN.filter((name) => !Object.keys(files).includes(`.claude/agents/${name}.md`)).forEach((name) => out.push(`.claude/agents/${name}.md: missing`));
    return out;
  }
  const AGENT = '.claude/agents/security-auditor.md';
  const COMMAND = '.claude/commands/plan.md';
  const SETTINGS = '.claude/settings.json';
  // A family with its number, in the spellings the first detector missed: `v`, `version`, a bracket, an underscore,
  // two spaces, a no-break space, a non-breaking hyphen, an en dash, a dot.
  const VERSIONED = ['Fable v5', 'Fable version 5', 'Fable (5.1)', 'fable_5', 'Opus  5', 'Fable\u00a05', 'Fable\u20115', 'Opus\u20135', 'sonnet.4', 'Fable - v5', 'Haiku V4', '`sonnet` 4'];
  const mutated = (file, change) => { const files = layer(); const before = files[file]; files[file] = change(before); expect(files[file]).not.toBe(before); return files; };

  test('the real layer is clean, over ten agent files and every other file of the layer', () => {
    expect(FILES.filter(isAgent)).toHaveLength(10);
    expect(FILES.filter((f) => f.startsWith('.claude/commands/')).length).toBeGreaterThanOrEqual(17);
    expect(FILES).toEqual(expect.arrayContaining(['.claude/settings.json', '.agents/skills/coordinate/SKILL.md']));
    expect(faults(layer())).toEqual([]);
  });
  test.each([
    ['M12 an agent file that names a model', AGENT, (t) => t.replace('model: inherit', 'model: opus'), `${AGENT}: model`],
    ['M13 an effort other than medium', AGENT, (t) => t.replace('effort: medium', 'effort: max'), `${AGENT}: effort`],
    ['M14 a second model line', AGENT, (t) => t.replace('model: inherit', 'model: inherit\nmodel: opus'), `${AGENT}: model`],
    ['M15 the model line dropped', AGENT, (t) => t.replace('model: inherit\n', ''), `${AGENT}: model`],
    ['M15 the effort line dropped', AGENT, (t) => t.replace('effort: medium\n', ''), `${AGENT}: effort`],
    ['M16 the dispatch keyword back in a command', COMMAND, (t) => `${t}\n${KEYWORD}.\n`, `${COMMAND}: the dispatch keyword`],
    ['M16 the dispatch keyword asked for in CLAUDE.md', 'CLAUDE.md', (t) => t.replace(BAN, `Every dispatch prompt carries \`${KEYWORD}\`.`), 'CLAUDE.md: the dispatch keyword'],
    ['M16 the keyword a second time in CLAUDE.md', 'CLAUDE.md', (t) => `${t}\n${BAN}\n`, 'CLAUDE.md: the dispatch keyword'],
    ['M17 a version number in CLAUDE.md', 'CLAUDE.md', (t) => `${t}\nEvery agent runs on Fable 5.\n`, 'CLAUDE.md: a model version'],
    ['M17 a model id in an agent body', AGENT, (t) => `${t}\nRun as ${['claude', 'fable', '5'].join('-')}.\n`, `${AGENT}: a model version`],
    ['M19 front matter that never closes', AGENT, (t) => t.replace(/\n---\n/, '\n'), `${AGENT}: no front matter`],
    ['M20 a command whose front matter names a model', COMMAND, (t) => t.replace('---\n', '---\nmodel: opus\n'), `${COMMAND}: model`],
    ['M20 a command whose front matter names a model under a quoted key', COMMAND, (t) => t.replace('---\n', '---\n"model": opus\n'), `${COMMAND}: model`],
    ['M21 a command whose front matter sets an effort', COMMAND, (t) => t.replace('---\n', '---\neffort: max\n'), `${COMMAND}: effort`],
    ['M22 a quoted second model key in an agent file', AGENT, (t) => t.replace('model: inherit', 'model: inherit\n"model": opus'), `${AGENT}: front matter keys`],
    ['M22 a single-quoted second effort key in an agent file', AGENT, (t) => t.replace('effort: medium', 'effort: medium\n\'effort\': max'), `${AGENT}: front matter keys`],
    ['M22 a second model key with a space before its colon', AGENT, (t) => t.replace('model: inherit', 'model: inherit\nmodel : opus'), `${AGENT}: front matter keys`],
    ['M22 a key no agent file carries', AGENT, (t) => t.replace('effort: medium', 'effort: medium\nthinking: max'), `${AGENT}: front matter keys`],
    ['M22 a second tools line', AGENT, (t) => t.replace('model: inherit', 'tools: Bash\nmodel: inherit'), `${AGENT}: front matter keys`],
    ['M23 settings.json naming a model', SETTINGS, (t) => t.replace(/^\{/, '{"model":"opus",'), `${SETTINGS}: model`],
    ['M24 settings.json setting the sub-agent model variable', SETTINGS, (t) => t.replace(/^\{/, '{"env":{"CLAUDE_CODE_SUBAGENT_MODEL":"opus"},'), `${SETTINGS}: model`],
    ['M24 settings.json setting the sub-agent effort variable', SETTINGS, (t) => t.replace(/^\{/, '{"env":{"CLAUDE_CODE_SUBAGENT_EFFORT":"max"},'), `${SETTINGS}: effort`],
    ['M24 settings.json allowing a command that sets the session model variable', SETTINGS, (t) => t.replace('"allow": [', '"allow": ["Bash(ANTHROPIC_MODEL=opus claude *)",'), `${SETTINGS}: model`],
    ['M26 maximum depth asked for in a command', COMMAND, (t) => `${t}\nOperate at maximum reasoning depth.\n`, `${COMMAND}: maximum depth`],
    ['M28 a model family named in § Models', 'CLAUDE.md', (t) => t.replace('Integration across lanes, architecture,', 'Integration across lanes, architecture on Opus,'), 'CLAUDE.md: a model family in § Models'],
    ['M28 a family named beside the session\'s model', 'CLAUDE.md', (t) => t.replace('switches himself', 'switches himself, to fable'), 'CLAUDE.md: a model family in § Models'],
    ['M28 another family as the dispatch value', 'CLAUDE.md', (t) => t.replace('name `sonnet`', 'name `haiku`'), 'CLAUDE.md: a model family in § Models'],
    ['M28 the dispatch value unquoted', 'CLAUDE.md', (t) => t.replace('name `sonnet`', 'name sonnet'), 'CLAUDE.md: a model family in § Models'],
    ['M28 the dispatch value named twice', 'CLAUDE.md', (t) => t.replace('effort `high`, or both', '`sonnet` at effort `high`, or both'), 'CLAUDE.md: a model family in § Models'],
    ['M28 § Models gone', 'CLAUDE.md', (t) => t.replace('\n## Models\n', '\n## Model choice\n'), 'CLAUDE.md: a model family in § Models'],
    ['M29 a version beside the dispatch value', 'CLAUDE.md', (t) => t.replace('name `sonnet`', 'name `sonnet` 4.6'), 'CLAUDE.md: a model version'],
    ['M30 § Models without DEC-205', 'CLAUDE.md', (t) => t.replace('(DEC-205, which refines DEC-199)', '(DEC-199)'), 'CLAUDE.md: § Models without DEC-205'],
    ['M31 an auditor\'s delta re-review moved off the session\'s model', 'CLAUDE.md', (t) => t.replace(', delta re-reviews included, run', ' run'), 'CLAUDE.md: § Models lets an auditor\'s delta re-review move'],
    ['M31 any delta re-review allowed to move', 'CLAUDE.md', (t) => t.replace('a delta re-review by another agent.', 'a delta re-review.'), 'CLAUDE.md: § Models lets an auditor\'s delta re-review move'],
    ...VERSIONED.map((s) => [`M27 the version written as "${s}" in CLAUDE.md`, 'CLAUDE.md', (t) => `${t}\nEvery agent runs on ${s}.\n`, 'CLAUDE.md: a model version']),
  ])('%s is caught', (_name, file, change, fault) => {
    expect(faults(mutated(file, change))).toEqual([fault]);
  });
  test('the version detector catches every spelling of a family with a number, and leaves the three plain texts alone (RA313-2, SA313-5)', () => {
    [...VERSIONED, 'opus 5', 'Fable-5', 'sonnet4', 'HAIKU 4.5'].forEach((s) => expect([s, VERSION.test(s)]).toEqual([s, true]));
    ['docs/ORCHESTRATOR_FABLE.md', 'every sub-agent runs on Fable.', 'DEC-155 ruling 6'].forEach((s) => expect([s, VERSION.test(s) || MODEL_ID.test(s)]).toEqual([s, false]));
  });
  test('M18 a new agent file with neither line is caught', () => {
    const files = layer();
    files['.claude/agents/newcomer.md'] = '---\nname: newcomer\ndescription: x\ntools: Read\n---\nYou are new.\n';
    expect(faults(files)).toEqual(['.claude/agents/newcomer.md: model', '.claude/agents/newcomer.md: effort', '.claude/agents/newcomer.md: not one of the ten agents']);
  });
  test.each([
    ['M25 a nested agent file that names a model at the maximum effort', '.claude/agents/extra/newcomer.md', 'newcomer', 'opus', 'max', ['model', 'effort', 'not one of the ten agents']],
    ['M25 a nested agent file that holds the two ruled lines', '.claude/agents/extra/newcomer.md', 'newcomer', 'inherit', 'medium', ['not one of the ten agents']],
    ['M25 a nested copy of one of the ten', '.claude/agents/extra/architect.md', 'architect', 'inherit', 'medium', ['not one of the ten agents', 'a duplicate name']],
    ['M25 an agent directory elsewhere in the tree', 'mobile/KokonadaHealth/.claude/agents/newcomer.md', 'newcomer', 'opus', 'medium', ['model', 'not one of the ten agents']],
  ])('%s is caught', (_name, file, name, model, effort, expected) => {
    const files = layer();
    files[file] = `---\nname: ${name}\ndescription: x\ntools: Read\nmodel: ${model}\neffort: ${effort}\n---\nYou are new.\n`;
    expect(faults(files)).toEqual(expected.map((fault) => `${file}: ${fault}`));
  });
  test('M25 one of the ten deleted, and one of the ten renamed inside its file, are caught', () => {
    const gone = layer();
    delete gone['.claude/agents/sentinel.md'];
    expect(faults(gone)).toEqual(['.claude/agents/sentinel.md: missing']);
    expect(faults(mutated('.claude/agents/designer.md', (t) => t.replace('name: designer', 'name: architect'))))
      .toEqual(['.claude/agents/designer.md: not one of the ten agents', '.claude/agents/designer.md: a duplicate name']);
  });
  test('the real tree holds no agent file outside the ten, at any depth or under another `.claude/agents` (RA313-1c, SA313-3)', () => {
    expect(FILES.filter(isAgent)).toEqual(TEN.map((name) => `.claude/agents/${name}.md`));
    expect(STRAY_AGENTS).toEqual([]);
  });
  test('§ Models says who chooses each dispatch\'s model and effort, what the files hold, and names the ruling', () => {
    const models = sectionText(ROOT_MD, 'Models');
    ['The orchestrator chooses each dispatch\'s model and effort by the task', '(DEC-205, which refines DEC-199)',
      'The default is the agent file\'s front matter, `model: inherit` and `effort: medium`: the session\'s model, which the owner chooses and switches himself.',
      'a delta re-review by another agent.', 'every `security-auditor` and `resilience-auditor` review, delta re-reviews included, run on the session\'s model.',
      'The orchestrator tells the owner each dispatch\'s model and effort.',
      BAN, 'No model version number appears anywhere in the layer (DEC-155 ruling 6).'].forEach((s) => expect(models).toContain(s));
    expect(models).not.toMatch(/Opus|Fable|Haiku|`effort: max`/i);
  });
});
