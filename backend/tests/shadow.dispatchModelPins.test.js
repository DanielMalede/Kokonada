/**
 * OPS-698 (#363's resilience audit, RA-2): DEC-205 lets the orchestrator name `sonnet` for a bounded dispatch, and only
 * CLAUDE.md § Models may say so. A command or agent file that hard-wires a model family into a dispatch ("dispatch
 * resilience-auditor with model `sonnet`") would quietly move a merge-gate approver off the session's model, so no
 * line of `.claude/agents/**` or `.claude/commands/**` names a model family. The corpus is read from the tracked tree
 * (and the untracked files git does not ignore), its size is pinned so an empty read cannot pass, and three planted
 * lines must each be caught.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const REPO_ROOT = path.join(__dirname, '..', '..');
const FAMILY = /\b(opus|fable|sonnet|haiku)\b/i;

const CORPUS = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', '.claude/agents', '.claude/commands'],
  { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }).split('\0').filter((f) => f.endsWith('.md')).sort();
const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8').replace(/\r\n?/g, '\n');

// Every line that names a model family, as `<file>:<line>`.
const familyLines = (files) => Object.entries(files).flatMap(([file, text]) => text.split('\n')
  .map((l, i) => (FAMILY.test(l) ? `${file}:${i + 1}` : null)).filter(Boolean));
const corpus = () => Object.fromEntries(CORPUS.map((f) => [f, read(f)]));

describe('OPS-698 · no agent or command file names a model family for a dispatch (DEC-205)', () => {
  test('the corpus is the ten agent files and the seventeen command files', () => {
    expect(CORPUS.filter((f) => f.startsWith('.claude/agents/'))).toHaveLength(10);
    expect(CORPUS.filter((f) => f.startsWith('.claude/commands/'))).toHaveLength(17);
    CORPUS.forEach((f) => expect([f, read(f).length > 0]).toEqual([f, true]));
  });

  test('no line of the real corpus names a model family', () => {
    expect(familyLines(corpus())).toEqual([]);
  });

  test.each([
    ['a command that dispatches an auditor on `sonnet`', '.claude/commands/review-pr.md', 'Dispatch resilience-auditor with model `sonnet`.'],
    ['an agent file that asks to run on Opus', '.claude/agents/architect.md', 'Run this review on Opus at effort high.'],
    ['a command that names a family in its prose', '.claude/commands/ship.md', 'Use the haiku model for the suite summary.'],
  ])('a planted line is caught: %s', (_name, file, line) => {
    const files = corpus();
    expect(Object.keys(files)).toContain(file);
    const lines = files[file].split('\n');
    files[file] = `${files[file]}\n${line}\n`;
    expect(familyLines(files)).toEqual([`${file}:${lines.length + 1}`]);
  });
});
