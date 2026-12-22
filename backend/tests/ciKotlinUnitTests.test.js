'use strict';

// OPS-717 (RA-2 of the resilience audit of #381): CI must RUN the Kotlin unit tests.
//
// WHY THIS EXISTS. The `mobile-android-compile` job compiled the Android surface and never ran
// `./gradlew :app:testDebugUnitTest`, so the native tests under `mobile/KokonadaHealth/android/app/src/test`
// guarded nothing on a pull request: a regression in a native module stayed green until someone ran Gradle by
// hand. This pin keeps the step in the job, in the right place and with the same gate as the steps beside it.
//
// It reads ci.yml the way ciWorkflowPermissions.test.js does: line by line, by indentation, with no YAML
// library. The checker is a function over the workflow's text, so the last block can show it fails on a
// workflow that lacks the step (a guard that parses nothing passes vacuously).

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const CI = path.join(__dirname, '..', '..', '.github', 'workflows', 'ci.yml');
const {
  JOB, GATE, WORKING_DIRECTORY, TEST_COUNT_FLOOR, COUNT_CHECK_COMMANDS, stepsOf, unitTestStepOf, kotlinUnitTestFailures, syntheticWorkflow,
} = require('./helpers/ciKotlinUnitTests');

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

  // RA-12: Gradle can exit 0 having run no test, so the step counts what ran. The tests below run the step's own script
  // (taken from ci.yml, not a copy) in bash, against a fake gradlew and fake result files, so the counting is proven on
  // real shell semantics and not read off the text.
  describe('the step counts the tests that ran (RA-12)', () => {
    const script = () => unitTestStepOf(CI_TEXT).run;

    it(`carries the count check with a floor of ${TEST_COUNT_FLOOR}, in the pinned text`, () => {
      expect(TEST_COUNT_FLOOR).toBe(144);
      const run = script();
      expect(run.split('\n')[0]).toBe('set -euo pipefail');
      for (const line of COUNT_CHECK_COMMANDS) expect(run).toContain(line);
    });

    // A work directory with a gradlew that exits `gradleExit` and `files` result files holding the given XML.
    function runStep({ gradleExit = 0, files }) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kotlin-unit-'));
      try {
        fs.writeFileSync(path.join(dir, 'gradlew'), `#!/bin/sh\nexit ${gradleExit}\n`);
        const results = path.join(dir, 'app', 'build', 'test-results', 'testDebugUnitTest');
        fs.mkdirSync(results, { recursive: true });
        files.forEach((xml, i) => fs.writeFileSync(path.join(results, `TEST-suite${i}.xml`), xml));
        const run = spawnSync('bash', ['-c', script()], { cwd: dir, encoding: 'utf8' });
        return { status: run.status, out: `${run.stdout}${run.stderr}` };
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
    // `n` passing testcases split over two suites.
    const suites = (n, extra = '') => {
      const cases = (from, to) => Array.from({ length: to - from }, (_, i) => `  <testcase name="t${from + i}" classname="C" time="0.001"/>`).join('\n');
      const half = Math.floor(n / 2);
      return [
        `<testsuite name="A" tests="${half}">\n${cases(0, half)}\n</testsuite>`,
        `<testsuite name="B" tests="${n - half}">\n${cases(half, n)}\n${extra}</testsuite>`,
      ];
    };

    it('passes with exactly the floor of testcases and prints the count', () => {
      const run = runStep({ files: suites(144) });
      expect(run.status).toBe(0);
      expect(run.out).toContain('Kotlin unit tests run: 144 (floor 144)');
    });

    it('passes above the floor', () => {
      expect(runStep({ files: suites(150) }).status).toBe(0);
    });

    it('fails one testcase below the floor', () => {
      const run = runStep({ files: suites(143) });
      expect(run.status).not.toBe(0);
      expect(run.out).toContain('only 143 Kotlin unit tests ran, below the floor of 144');
    });

    it('fails when a testcase has a failure, with 144 testcases in all', () => {
      const run = runStep({ files: suites(143, '  <testcase name="bad" classname="C"><failure message="x">trace</failure></testcase>\n') });
      expect(run.status).not.toBe(0);
      expect(run.out).toContain('reported a failure or an error');
    });

    it('fails when a testcase has an error, with 144 testcases in all', () => {
      const run = runStep({ files: suites(143, '  <testcase name="bad" classname="C"><error message="x">trace</error></testcase>\n') });
      expect(run.status).not.toBe(0);
    });

    it('fails when no result file was written', () => {
      expect(runStep({ files: [] }).status).not.toBe(0);
    });

    it('fails when Gradle itself fails, whatever the result files say', () => {
      expect(runStep({ gradleExit: 1, files: suites(144) }).status).not.toBe(0);
    });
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
