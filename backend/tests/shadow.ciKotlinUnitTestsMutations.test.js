'use strict';

// OPS-717 (RA-11 of the resilience audit of #381): ciKotlinUnitTests.test.js read a neutered unit-test step as fine.
//
// WHY THIS EXISTS. The pin only looked for `./gradlew ... :app:testDebugUnitTest` somewhere on a line, so a step that
// ran it and ignored the result (`|| true`, a trailing `; true`), ran it without running it (`--dry-run`, `-m`), left
// the tests out of it (`-x`, `--exclude-task`), kept going past a failure (`--continue`), or sat in a job that cannot
// fail (job-level `continue-on-error`) still passed. Each mutation below is planted on a synthetic workflow and must be
// rejected; the good step and a job-level `continue-on-error: false` must be accepted, so the checker is not rejecting
// everything.

const {
  GATE, WORKING_DIRECTORY, GOOD_COMMAND, kotlinUnitTestFailures, syntheticWorkflow,
} = require('./helpers/ciKotlinUnitTests');

const GOOD = GOOD_COMMAND;

const step = (run, extra = []) => [
  '      - name: Gradle unit tests',
  `        if: ${GATE}`,
  `        run: ${run}`,
  `        working-directory: ${WORKING_DIRECTORY}`,
  ...extra,
];

describe('ciKotlinUnitTests checker: mutations of the unit-test step (OPS-717, RA-11)', () => {
  it('accepts the good step', () => {
    expect(kotlinUnitTestFailures(syntheticWorkflow(step(GOOD)))).toEqual([]);
  });

  it('accepts a job-level continue-on-error: false', () => {
    expect(kotlinUnitTestFailures(syntheticWorkflow(step(GOOD), ['    continue-on-error: false']))).toEqual([]);
  });

  describe.each([
    ['`|| true`', `${GOOD} || true`],
    ['`; true`', `${GOOD}; true`],
    ['`|| echo ignored`', `${GOOD} || echo ignored`],
    ['a `&` chain', `${GOOD} & true`],
    ['`-x :app:testDebugUnitTest`', GOOD.replace(':app:testDebugUnitTest', ':app:testDebugUnitTest -x :app:testDebugUnitTest')],
    ['`--exclude-task :app:testDebugUnitTest`', GOOD.replace(':app:testDebugUnitTest', ':app:testDebugUnitTest --exclude-task :app:testDebugUnitTest')],
    ['`--dry-run`', `${GOOD} --dry-run`],
    ['`-m`', `${GOOD} -m`],
    ['`--continue`', `${GOOD} --continue`],
    ['a different task', GOOD.replace(':app:testDebugUnitTest', ':app:testDebugUnitTest :app:tasks')],
  ])('rejects a unit-test step with %s', (_label, run) => {
    it('and the checker reports it', () => {
      const failures = kotlinUnitTestFailures(syntheticWorkflow(step(run)));
      expect(failures.length).toBeGreaterThan(0);
    });
  });

  it('rejects a script that runs the good command and then ignores its result', () => {
    const run = ['|', `          ${GOOD}`, '          true'].join('\n');
    expect(kotlinUnitTestFailures(syntheticWorkflow(step(run))).length).toBeGreaterThan(0);
  });

  it('rejects a step that runs under another shell', () => {
    expect(kotlinUnitTestFailures(syntheticWorkflow(step(GOOD, ['        shell: python {0}']))).length).toBeGreaterThan(0);
  });

  describe.each(['true', "'true'", '${{ true }}'])('rejects a job-level continue-on-error: %s', (value) => {
    it('because a failing test could not turn the job red', () => {
      const failures = kotlinUnitTestFailures(syntheticWorkflow(step(GOOD), [`    continue-on-error: ${value}`]));
      expect(failures.length).toBeGreaterThan(0);
    });
  });
});
