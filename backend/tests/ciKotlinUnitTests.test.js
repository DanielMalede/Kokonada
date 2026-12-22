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
const { JOB, GATE, WORKING_DIRECTORY, stepsOf, kotlinUnitTestFailures, syntheticWorkflow } = require('./helpers/ciKotlinUnitTests');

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
    const workflow = (extraStep) => syntheticWorkflow(extraStep);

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
