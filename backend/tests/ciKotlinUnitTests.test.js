'use strict';

// OPS-717 (RA-2 of the resilience audit of #381): CI must RUN the Kotlin unit tests.
//
// WHY THIS EXISTS. The `mobile-android-compile` job compiled the Android surface and never ran
// `./gradlew :app:testDebugUnitTest`, so the native tests under `mobile/KokonadaHealth/android/app/src/test`
// (129 of them on the build-plan branch) guarded nothing on a pull request: a regression in a native module
// stayed green until someone ran Gradle by hand. This pin keeps the step in the job, in the right place and
// with the same gate as the steps beside it.
//
// It reads ci.yml the way ciWorkflowPermissions.test.js does: line by line, by indentation, with no YAML
// library. The checker is a function over the workflow's text, so the last block can show it fails on a
// workflow that lacks the step (a guard that parses nothing passes vacuously).

const fs = require('fs');
const path = require('path');

const CI = path.join(__dirname, '..', '..', '.github', 'workflows', 'ci.yml');
const JOB = 'mobile-android-compile';
const GATE = "steps.changes.outputs.android == 'true'";
const WORKING_DIRECTORY = 'mobile/KokonadaHealth/android';

const indentOf = (line) => line.match(/^ */)[0].length;
const isSkippable = (line) => /^\s*(#.*)?$/.test(line);
const unquote = (value) => value.replace(/^(['"])(.*)\1$/, '$2');
const keyOf = (line) => (line.match(/^\s*([\w-]+):/) || [])[1];
const inlineOf = (line) => line.replace(/^\s*[\w-]+:\s*/, '').replace(/\s+#.*$/, '').trim();

// Every line below `headerIdx` indented deeper than it; `-1` is the document root.
function blockIndices(lines, headerIdx) {
  const headerIndent = headerIdx < 0 ? -1 : indentOf(lines[headerIdx]);
  const out = [];
  for (let i = headerIdx + 1; i < lines.length; i += 1) {
    if (isSkippable(lines[i])) continue;
    if (indentOf(lines[i]) <= headerIndent) break;
    out.push(i);
  }
  return out;
}

function directChildIndices(lines, headerIdx) {
  const inner = blockIndices(lines, headerIdx);
  if (inner.length === 0) return [];
  const childIndent = indentOf(lines[inner[0]]);
  return inner.filter((i) => indentOf(lines[i]) === childIndent);
}

const findDirectKey = (lines, headerIdx, key) => (
  headerIdx === undefined ? undefined
    : directChildIndices(lines, headerIdx).find((i) => keyOf(lines[i]) === key)
);

// A `run: |` script as the runner receives it: dedented, comments and blank lines kept.
function blockScalar(lines, keyIdx) {
  const keyIndent = indentOf(lines[keyIdx]);
  const body = [];
  for (let i = keyIdx + 1; i < lines.length; i += 1) {
    if (lines[i].trim() !== '' && indentOf(lines[i]) <= keyIndent) break;
    body.push(lines[i]);
  }
  while (body.length > 0 && body[body.length - 1].trim() === '') body.pop();
  const depth = Math.min(...body.filter((l) => l.trim() !== '').map(indentOf));
  return body.map((l) => l.slice(depth)).join('\n');
}

function parseStep(stepLines) {
  // `- key: value` becomes `  key: value`, so the step reads as an ordinary mapping.
  const lines = stepLines.map((l, i) => (i === 0 ? l.replace(/^(\s*)- /, '$1  ') : l));
  const step = {};
  for (const i of directChildIndices(lines, -1)) {
    const key = keyOf(lines[i]);
    const inline = inlineOf(lines[i]);
    step[key] = /^[|>][+-]?$/.test(inline) ? blockScalar(lines, i) : unquote(inline);
  }
  return step;
}

// The steps of one job, in order.
function stepsOf(text, jobId) {
  const lines = text.split(/\r?\n/);
  const jobIdx = findDirectKey(lines, findDirectKey(lines, -1, 'jobs'), jobId);
  const stepsIdx = findDirectKey(lines, jobIdx, 'steps');
  if (stepsIdx === undefined) return [];
  const starts = directChildIndices(lines, stepsIdx);
  const end = blockIndices(lines, stepsIdx).pop() + 1;
  return starts.map((s, k) => parseStep(lines.slice(s, k + 1 < starts.length ? starts[k + 1] : end)));
}

// The shell commands of a `run:` script, comments and blanks dropped.
const commandsOf = (run) => run.split('\n').map((l) => l.trim()).filter((l) => l !== '' && !l.startsWith('#'));
const runsUnitTests = (step) => typeof step.run === 'string'
  && commandsOf(step.run).some((c) => /(^|[\s;&|])\.\/gradlew\s[^#]*:app:testDebugUnitTest(\s|$)/.test(c));

// Everything wrong with the job's Kotlin unit-test step; [] when it is as OPS-717 requires.
function kotlinUnitTestFailures(text) {
  const steps = stepsOf(text, JOB);
  if (steps.length === 0) return [`job ${JOB} was not found or has no steps`];
  const at = steps.findIndex(runsUnitTests);
  if (at < 0) return [`${JOB} has no step that runs ./gradlew :app:testDebugUnitTest`];

  const step = steps[at];
  const failures = [];
  if (step.if !== GATE) failures.push(`the unit-test step's if is ${JSON.stringify(step.if)}, not ${JSON.stringify(GATE)}`);
  if (step['working-directory'] !== WORKING_DIRECTORY) {
    failures.push(`the unit-test step runs in ${JSON.stringify(step['working-directory'])}, not ${WORKING_DIRECTORY}`);
  }
  if (step['continue-on-error'] !== undefined && step['continue-on-error'] !== 'false') {
    failures.push(`the unit-test step is continue-on-error: ${step['continue-on-error']}, so a failing test cannot turn the job red`);
  }

  // What the Gradle run needs first: Node, Java, the Android SDK and the JS dependencies (autolinking reads them).
  const needs = [
    ['actions/setup-node', (s) => /^actions\/setup-node(@|$)/.test(s.uses || '')],
    ['actions/setup-java', (s) => /^actions\/setup-java(@|$)/.test(s.uses || '')],
    ['android-actions/setup-android', (s) => /^android-actions\/setup-android(@|$)/.test(s.uses || '')],
    ['npm ci', (s) => typeof s.run === 'string' && commandsOf(s.run).some((c) => /^npm ci(\s|$)/.test(c))],
  ];
  for (const [label, matches] of needs) {
    const first = steps.findIndex(matches);
    if (first < 0) failures.push(`the job has no ${label} step`);
    else if (first > at) failures.push(`${label} comes after the unit-test step`);
  }
  return failures;
}

const CI_TEXT = fs.readFileSync(CI, 'utf8');

describe(`CI runs the Kotlin unit tests (OPS-717, RA-2 of #381)`, () => {
  it(`${JOB} runs :app:testDebugUnitTest, gated, blocking, after its setup`, () => {
    expect(kotlinUnitTestFailures(CI_TEXT)).toEqual([]);
  });

  it('the job still has the compile step and the paths-filter the unit-test step is gated by', () => {
    const steps = stepsOf(CI_TEXT, JOB);
    expect(steps.some((s) => s.id === 'changes' && /^dorny\/paths-filter(@|$)/.test(s.uses || ''))).toBe(true);
    const compile = steps.find((s) => typeof s.run === 'string' && /:app:compileDebugKotlin/.test(s.run));
    expect(compile).toBeDefined();
    expect(compile.if).toBe(GATE);
    expect(compile['working-directory']).toBe(WORKING_DIRECTORY);
  });

  describe('the checker is not passing vacuously', () => {
    const workflow = (extraStep) => [
      'on: pull_request',
      'jobs:',
      `  ${JOB}:`,
      '    runs-on: ubuntu-24.04',
      '    steps:',
      '      - uses: actions/checkout@v4',
      '      - id: changes',
      '        uses: dorny/paths-filter@v3',
      '      - uses: actions/setup-node@v4',
      '      - uses: actions/setup-java@v4',
      '      - uses: android-actions/setup-android@v4',
      '      - name: Install JS dependencies',
      '        run: npm ci',
      '      - name: Gradle compile',
      `        if: ${GATE}`,
      '        run: ./gradlew :app:compileDebugKotlin',
      `        working-directory: ${WORKING_DIRECTORY}`,
      ...extraStep,
    ].join('\n');

    const good = [
      '      - name: Gradle unit tests',
      `        if: ${GATE}`,
      '        run: chmod +x gradlew && ./gradlew :app:testDebugUnitTest --console=plain',
      `        working-directory: ${WORKING_DIRECTORY}`,
    ];

    it('accepts a correct step', () => {
      expect(kotlinUnitTestFailures(workflow(good))).toEqual([]);
    });

    it('rejects a job with no unit-test step', () => {
      expect(kotlinUnitTestFailures(workflow([]))).toEqual([`${JOB} has no step that runs ./gradlew :app:testDebugUnitTest`]);
    });

    it('rejects a unit-test command that is only a comment', () => {
      const step = good.map((l) => (l.includes(' run:')
        ? '        run: |\n          # ./gradlew :app:testDebugUnitTest\n          chmod +x gradlew'
        : l));
      expect(kotlinUnitTestFailures(workflow(step))).toEqual([`${JOB} has no step that runs ./gradlew :app:testDebugUnitTest`]);
    });

    it('rejects a missing or different gate', () => {
      expect(kotlinUnitTestFailures(workflow(good.filter((l) => !l.includes(' if:'))))).toHaveLength(1);
      expect(kotlinUnitTestFailures(workflow(good.map((l) => l.replace("== 'true'", "!= 'false'"))))).toHaveLength(1);
    });

    it('rejects continue-on-error, however it is written', () => {
      for (const value of ['true', "'true'", '${{ true }}']) {
        const step = [...good, `        continue-on-error: ${value}`];
        expect(kotlinUnitTestFailures(workflow(step))).toHaveLength(1);
      }
    });

    it('rejects the wrong working directory', () => {
      expect(kotlinUnitTestFailures(workflow(good.map((l) => l.replace(WORKING_DIRECTORY, 'mobile/KokonadaHealth'))))).toHaveLength(1);
    });

    it('rejects a unit-test step placed before its setup', () => {
      const text = workflow(good).split('\n');
      const checkout = text.indexOf('      - uses: actions/checkout@v4');
      text.splice(checkout + 1, 0, ...good);
      expect(kotlinUnitTestFailures(text.join('\n')).length).toBeGreaterThan(0);
    });

    it('reads the real job, not an empty one', () => {
      expect(stepsOf(CI_TEXT, JOB).length).toBeGreaterThanOrEqual(8);
      expect(stepsOf(CI_TEXT, 'no-such-job')).toEqual([]);
    });
  });
});
