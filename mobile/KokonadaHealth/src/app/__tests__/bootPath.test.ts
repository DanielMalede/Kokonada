/// <reference types="node" />
// The test build's boot path (own:v2-test-build): v1's AppFlow ran prodBootstrap.startApp; the v2 entry reaches the same
// steps through the local-first ignition. App → AppRoot (bindShellServices by default) → ignite = startAppLocalFirst
// (phase 2: /me, the socket, the player only on a server-confirmed Spotify link, the health lane, cold persistence) and
// runFirstBoot; a fresh sign-in runs completeSignIn → onSignedIn (the socket, the lane, cold persistence); a session end
// runs profileController.logout's one teardown (socket, player, lane, stores). startPlayback stays uncalled
// (shadow.healthLane). These are source pins over the production files; the behaviour of each step is
// prodBootstrap.test's and the shadow suites'.

import * as fs from 'fs';
import * as path from 'path';
// Line comments only (not the `//` inside a URL): a `/**` glob inside a line comment would fool a block stripper.
const stripComments = (src: string): string => src
  .split('\n')
  .map((line) => line.replace(/(^|[^:'"`])\/\/.*$/, '$1'))
  .join('\n');

const SRC = path.resolve(__dirname, '..', '..');
const read = (rel: string) => stripComments(fs.readFileSync(path.join(SRC, rel), 'utf8'));

describe('the v2 entry reaches v1 startApp\'s ignition steps', () => {
  it('AppRoot binds the real shell services by default and ignites once per services', () => {
    const root = read('app/AppRoot.tsx');
    expect(root).toMatch(/bind = bindShellServices/);
    expect(root).toMatch(/services\.ignite\(\)/);
  });

  it('the shell services ignite the local-first boot and the first-boot reset, and sign in through completeSignIn', () => {
    const bindings = read('app/shellBindings.ts');
    expect(bindings).toMatch(/await startAppLocalFirst\(adapter\.localFirst\)/);
    expect(bindings).toMatch(/await runFirstBoot\(/);
    expect(bindings).toMatch(/completeSignIn,/);
    expect(bindings).toMatch(/await profileController\.logout\(\)/);
  });

  it('the local-first phase 2 starts the socket, the gated player, the health lane and cold persistence', () => {
    const boot = read('prodBootstrap.ts');
    const phase2 = boot.slice(boot.indexOf('async function runNetworkPhase'), boot.indexOf('function networkOnce'));
    for (const step of [/playbackSocket\.ensureConnected\(\)/, /connectPlayerIfLinked\(\{/, /startHealthLane\(\)/, /cp\.attach\(\)/]) expect(phase2).toMatch(step);
    const signedIn = boot.slice(boot.indexOf('export async function onSignedIn'), boot.indexOf('// -----'));
    for (const step of [/orchestrator\.resume\(\)/, /playbackSocket\.ensureConnected\(\)/, /healthLane\.evaluate\(/]) expect(signedIn).toMatch(step);
  });

  it('App composes the test build over that AppRoot', () => {
    const app = fs.readFileSync(path.join(SRC, '..', 'App.tsx'), 'utf8');
    expect(app).toMatch(/<AppRoot compose=\{TEST_BUILD \? composeTestBuild : undefined\} \/>/);
  });
});
