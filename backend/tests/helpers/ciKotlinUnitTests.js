'use strict';

// The checker behind backend/tests/ciKotlinUnitTests.test.js and shadow.ciKotlinUnitTestsMutations.test.js (OPS-717).
// It reads .github/workflows/ci.yml the way ciWorkflowPermissions.test.js does: line by line, by indentation, with no
// YAML library, and returns what is wrong with the Kotlin unit-test step of the Android job as an array of strings.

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
  const jobIdx = jobIndexOf(lines, jobId);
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

// The command the unit-test step runs, and nothing else on its line: no `||`, no `;` or `&` chain, no `-x`,
// `--exclude-task`, `-m`, `--dry-run` or `--continue` (RA-11).
const GOOD_COMMAND = 'chmod +x gradlew && ./gradlew :app:testDebugUnitTest --console=plain';

// RA-12: after Gradle, in the same step, count the `<testcase` elements the run wrote and fail below the floor or on any
// `<failure` or `<error`. Gradle can exit 0 having run no test (a filter, a source set moved, a task that no longer
// depends on the tests), and the count is what shows it. Pinned line by line; ci.yml carries these lines verbatim.
const TEST_COUNT_FLOOR = 144;
const COUNT_CHECK_COMMANDS = [
  'results=app/build/test-results/testDebugUnitTest',
  `floor=${TEST_COUNT_FLOOR}`,
  'count=$(awk \'{ n += gsub(/<testcase[ >]/, "&") } END { print n + 0 }\' "$results"/*.xml)',
  'echo "Kotlin unit tests run: $count (floor $floor)"',
  'if [ "$count" -lt "$floor" ]; then',
  'echo "::error::only $count Kotlin unit tests ran, below the floor of $floor"',
  'exit 1',
  'fi',
  "if grep -Eq '<(failure|error)[ >/]' \"$results\"/*.xml; then",
  'echo "::error::a Kotlin unit test reported a failure or an error"',
  'exit 1',
  'fi',
];
// The only two scripts the step may run: the bare command, or it with the count check after it.
const ALLOWED_SCRIPTS = [
  [GOOD_COMMAND],
  ['set -euo pipefail', GOOD_COMMAND, ...COUNT_CHECK_COMMANDS],
];

const jobIndexOf = (lines, jobId) => findDirectKey(lines, findDirectKey(lines, -1, 'jobs'), jobId);

// The job's Kotlin unit-test step as parsed, or undefined.
const unitTestStepOf = (text, jobId = JOB) => stepsOf(text, jobId).find(runsUnitTests);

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
  if (step.shell !== undefined && step.shell !== 'bash') {
    failures.push(`the unit-test step runs under shell ${JSON.stringify(step.shell)}, not the default bash`);
  }
  const commands = commandsOf(step.run);
  if (!ALLOWED_SCRIPTS.some((allowed) => allowed.length === commands.length && allowed.every((c, i) => c === commands[i]))) {
    failures.push(`the unit-test step runs ${JSON.stringify(commands)}, not exactly ${JSON.stringify(GOOD_COMMAND)} (optionally followed by the pinned test-count check)`);
  }
  const lines = text.split(/\r?\n/);
  const jobCoe = findDirectKey(lines, jobIndexOf(lines, JOB), 'continue-on-error');
  if (jobCoe !== undefined && unquote(inlineOf(lines[jobCoe])) !== 'false') {
    failures.push(`job ${JOB} is continue-on-error: ${inlineOf(lines[jobCoe])}, so a failing test cannot turn the job red`);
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


// A minimal workflow with the Android job: the setup steps, the compile step, then `stepLines` (the steps under
// test, already indented as `      - ...`), with `jobLines` (job-level keys, indented as `    key: value`) after runs-on.
const syntheticWorkflow = (stepLines, jobLines = []) => [
  'on: pull_request',
  'jobs:',
  `  ${JOB}:`,
  '    runs-on: ubuntu-24.04',
  ...jobLines,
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
  ...stepLines,
].join('\n');

module.exports = {
  JOB, GATE, WORKING_DIRECTORY, GOOD_COMMAND, TEST_COUNT_FLOOR, COUNT_CHECK_COMMANDS,
  stepsOf, unitTestStepOf, kotlinUnitTestFailures, syntheticWorkflow,
};
