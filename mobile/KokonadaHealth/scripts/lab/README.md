# The Design Lab (MB-084)

The Design Lab renders design scenes on a real phone for evidence captures. It is never part of
the app people install. Apple 2.3.1(a) with 2.2 and Google Play's Deceptive Behavior policy forbid
hidden or dormant features in **any** uploaded build: every Play Console track, App Store Connect,
and TestFlight. So the lab is kept **absent** from every build that can be uploaded, not merely
unreachable in it. That is done by structure, and the checks below prove it.

## Where it lives

| Part | Path | In which build |
|---|---|---|
| JS entry | `index.lab.js` | the `lab` build type only, bundled by the lab scripts |
| JS code | `src/design/lab/` | reached only from `index.lab.js` |
| Sentinel | `src/design/lab/sentinel.ts` | a string no other module holds; the checks search for it |
| Android activity, manifest, name | `android/app/src/lab/` | merged into the `lab` build type only |
| Build type | `lab` in `android/app/build.gradle` | package `com.kokonadahealth.lab`, debug-signed, never uploaded |

The `lab` build type is release-equivalent (not debuggable; Hermes; JS built with `--dev false`).
It is a separate package that installs beside the real app and shares none of its data. Its
manifest removes the real app's activities, the network permission, every health, Bluetooth and
location permission, and both of the real app's URL schemes. It is opened by an explicit intent
with launch arguments, never by a deep link.

## How exclusion is enforced

No npm scripts for the lab: `package.json` is in the iOS job's filter (ci.yml), and a scripts-only edit buys a macOS run.
Every command below is a direct `node scripts/lab/<name>.mjs` call.

- **`index.js` never imports the lab.** `src/design/lab/__tests__/labExclusion.test.ts` checks
  this on every jest run: the import closure of `index.js`, and every import edge into the lab.
- **`node scripts/lab/assertLabExcluded.mjs`** (CI, job "Mobile — jest"):
  - Metro bundles `index.js` with the release Gradle task's own flags, and `hermesc` compiles it.
  - The JS, the sourcemap and the Hermes bytecode must hold no lab trace.
  - Positive control: the same pipeline over `index.lab.js` must show the sentinel. Otherwise a
    clean result proves nothing.
- **`node scripts/lab/assertManifests.mjs`** (CI, job "Mobile — Android compile check"):
  - Every merged manifest Gradle wrote is checked.
  - `release`, and any other variant that is not the lab, declares no lab component.
  - The same variants pass the upload permission gate (`scripts/lab/uploadPermissions.mjs`, MB-093):
    no location for API 23 and up, no COARSE or BACKGROUND location, FINE and the legacy Bluetooth
    permissions only up to API 30, a `neverForLocation` scan, and no permission off the allow-list.
  - The lab declares none of the real app.
- **`node scripts/lab/assertPagesBoundary.mjs`** (OPS-506; CI runs it through
  `scripts/lab/__tests__/assertPagesBoundary.test.ts` in the jest shards of the check "Mobile — jest"):
  - Batch pages (DEC-192, `/page` BATCH MODE) are built under `src/pages/` and stay lab-only until
    their cutover. The guard walks the import graph from `App.tsx`, and from the release entry
    `index.js` when it exists. It fails (exit 1) when that graph reaches any file under `src/pages/`,
    matched without regard to case, and prints the import chain to each such file.
  - In `index.js`, the walk skips two edges, `./src/design/v2/preview/devRoot.tsx` and
    `./scripts/lab/parity/devRoot.tsx` (the parity walk), and each only when every occurrence of it is
    inside `if (__DEV__) { ... }`. Metro folds that branch away with `--dev false`. Every other edge
    out of `index.js` is walked.
  - The walk follows relative imports on every platform, through `importGraph.mjs`. It also follows
    the names of local packages: every `file:` or `link:` dependency in `package.json` (today
    `@kokonada/spotify-remote` and `eslint-plugin-kokonada`). A local package resolves through its
    `react-native`, then its `browser`, then its `main` field, as Metro resolves it. Its source is app
    code, so a walk that stopped at package names would miss the edges it adds.
  - Every resolved file is reduced to its real path, so a symlink or junction into `src/pages/` is
    seen as the page it is. Metro follows symlinks.
  - "Outside the Design Lab route" is defined as `assertLabExcluded.mjs` and `labExclusion.test.ts`
    define the lab: the lab's own entry `index.lab.js` and the modules under `src/design/lab/`
    (`isLabPath`). The release graph never enters the lab; `assertLabExcluded.mjs` fails if it does.
    So the walk does not stop at a lab module. A page that `App.tsx` reaches by any path is outside
    the lab route, and a page reached only from `index.lab.js` is inside it.
  - Exit 2 means the check could not run, and it is never a pass. The walk does not model these, so
    each one exits 2 rather than hide the edges it adds. The resolver configuration is read against
    an allowlist:
    - There is no `App.tsx`, or no readable `package.json`.
    - `metro.config.js` sets anything other than `resolver.blockList`, requires anything other than
      `@react-native/metro-config`, calls anything other than `getDefaultConfig` and `mergeConfig`,
      names any other string, composes a string from a template, or assigns to a member.
    - `babel.config.js` sets anything other than `presets` and `plugins`, names anything other than
      the preset and the plugin it names today, requires a module, calls anything other than
      `api.cache`, or composes a string from a template.
    - `index.js` declares or sets its own `__DEV__`, so its `if (__DEV__)` branch is not the build flag.
    - A directory between a walked file and the root holds a `.babelrc*`, or a `package.json` that is
      not a local package's own manifest.
    - Any other babel or Metro config file exists (`.babelrc*`, `babel.config.json`,
      `metro.config.cjs`, …).
    - `package.json` has a `babel`, `metro`, `browser` or `react-native` key, `workspaces`, a `file:`
      or `link:` peer, or a `workspace:` or `portal:` dependency.
    - A local package has an `exports` map (for a subpath import too), a main field that is not a
      string, or resolves to no file.
    - A file uses an absolute specifier.
    - A relative import names a directory that has its own `package.json`.
  - When run without `--root`, the walk must also reach `src/navigation/AppFlow.tsx`. If it does not,
    the guard exits 2, because a walk that misses it is not seeing the app.
  - When there is no `src/pages/` folder yet, the guard passes and says that no batch page entry
    exists.
  - The cutover PR that first puts a page into navigation has to change this guard, so that it
    names the pages that are in navigation.
- **Gradle refuses:**
  - to configure while `ENTRY_FILE` is set. The React Native plugin applies that variable to every
    variant, release included. Never use it.
  - to build the lab as an App Bundle (`bundleLab`). An App Bundle is the format Play Console takes.
  - to package a lab APK without its bundle in `android/app/src/lab/assets/`.

  Because `lab` is a build type, the aggregate `assemble` and `build` tasks now include it, and they
  stop at that last refusal until the lab bundle exists. Build the variant you mean
  (`assembleDebug`, `assembleRelease`, `bundleRelease`).

## Before any upload

Scan the exact file you are about to upload. Exit 0 means no trace was found; 1 means a trace was
found; 2 means the scan could not run.

```sh
node scripts/lab/assertLabExcluded.mjs --scan android/app/build/outputs/bundle/release/app-release.aab
```

## Building the lab and capturing on a phone (OPS-100)

Run these from a clean commit. Every step refuses rather than produce evidence whose build it
cannot prove.

1. **`node scripts/lab/bundleLab.mjs`** bundles `index.lab.js` exactly as the release task bundles `index.js`
   (Metro `--dev false`, then `hermesc -O`). It writes `android/app/src/lab/assets/index.android.bundle`
   and `lab-stamp.json` (the commit, an empty porcelain, and the bundle's sha256). Then it copies each
   `.ttf` of `assets/fonts` into `android/app/src/lab/assets/fonts/`, where React Native on Android
   loads `fonts/<family>.ttf` (UI-072); that folder merges into the lab build type alone. It runs from
   the real path only: Metro breaks under a `subst` drive.
2. **`node scripts/lab/buildLabApk.mjs`** builds `:app:assembleLab` for arm64-v8a (the phone) and x86_64 (the API 35
   emulator, which cannot start an arm64-only lab, OPS-477). On Windows it maps the repository to
   a free drive letter (never `W:`) because the native build fails on a long path. It points
   `autolinking.json` at that drive, then puts the file back byte for byte and removes the drive,
   even when the build fails. It checks that the APK carries the stamped bundle and native libraries
   for exactly those two ABIs, the same files under each, and it never installs anything.
3. **Install it yourself,** beside the real app: `adb install -r android/app/build/outputs/apk/lab/app-lab.apk`.
   The package is `com.kokonadahealth.lab` and it is debug-signed, so the real app and its data are
   untouched. Every worktree signs the lab with the main checkout's debug keystore. If `install -r`
   still reports a signature mismatch (a lab installed from an older route), remove only the lab:
   `adb uninstall com.kokonadahealth.lab`. Never shorten the package: `com.kokonadahealth` is the
   real app, with its data. `scripts/lab/__tests__/uninstallPin.test.ts` keeps every uninstall in the
   lab tooling on the exact lab package.
4. **`node scripts/lab/capture.mjs --plan scripts/lab/capture-plans/smoke.json --out <folder outside the repo>`**:
   - **It refuses unless:**
     - the stamp chain holds: HEAD, porcelain, stamp, the APK's bundle and stamp, and the installed
       APK are all this build;
     - the OS is not forcing dark mode onto apps.
   - **Before any change,** it saves the phone's settings to `<out>/device-original-state.json`.
   - **For each shot:**
     - it launches the lab fresh with the shot's arguments and waits for READY;
     - it refuses the shot unless READY says the app is laid out right to left (F-13) and reports
       the font scale the shot set, within 0.01; the row keeps that scale beside the OS setting;
     - it grabs the screen raw twice and requires sRGB and a settled frame;
     - it hashes only the app region (the system bars are excluded) and keeps a lossless PNG crop;
     - it writes a schema-checked manifest row.
   - **Across launches,** a shot captured twice must hash the same (QA-078), and a still shot must
     draw zero frames.
   - **On every exit, Ctrl-C included,** it restores the phone and writes `manifest.json`.
   - **If a run was killed hard,** run `node scripts/lab/capture.mjs --restore --out <that folder>`.

`node scripts/lab/capture.mjs --check` verifies the build's stamp chain with no phone attached.

### The lab's direction (RA-48)

- A shot may name its direction with `args.dir`: `rtl` or `ltr`, nothing else. The harness passes it to the lab as the
  `dir` extra.
- `DesignLabActivity` reads that extra before React starts. Every capture launch force-stops the lab first, so React reads
  the direction fresh. Anything other than `ltr` keeps the right-to-left default (F-13), and `ltr` also stops allowing RTL,
  so a device in an RTL locale cannot turn it back.
- The lab refuses a value other than `rtl` or `ltr`. LabRoot also refuses to send READY when the asked direction is not the
  one React Native laid out (`I18nManager.isRTL`): it sends an ERROR that names both.
- READY echoes `dir`. The harness refuses a shot whose observed `isRTL` is not the asked direction, or whose READY does not
  echo it. A shot that names no `dir` is held to right to left, as before.
- The manifest row records the observed `isRTL` and the tier JS observed (`motion.tier`).

### The F10 component scenes and the G8 session

- `src/design/lab/sceneGroups/f10.ts` registers one scene per F10 B1 component: C01 to C12 and H01 to H15, on both faces and
  in both scripts (`f10.abyss.<face>.<item>.<script>`).
- Each scene draws its component through its public props, in the lab's own words, at the tier the motion policy gives on
  the device's settings. READY reports that tier.
- `capture-plans/f10-b1.json` holds the designer's M8: dark and light, × EN left to right and HE right to left, × font 1.0
  and 2.0. Beside it are a dark battery-saver shot (+DB) and a light still shot for the items with motion.
- `capture-plans/g8-b1.json` is the session it runs in, apart from the V1 evidence session `v1.json`. Every part plan is in
  exactly one session.

## The parity walk

`scripts/lab/parity/` compares the app with the design prototype, state by state. It is not the lab:
it runs in the debug build of the real package through Metro, and only while its driver answers.

- `stateTable.json` is the one table: a state's name, the words that must show, the prototype's way to it
  and what the driver has to press. `states.ts` holds the app's way to each. A state in one and not
  in the other fails `parity/__tests__/states.test.tsx`, and so does a state that does not mount.
- At start, `devRoot.tsx` asks `http://127.0.0.1:8099/hello` once. When a driver answers (it comes
  through `adb reverse`), the walk is shown **instead of** the app, which is never mounted: its store,
  session, services and saved words are not read. With no driver the app starts as usual. The
  developer menu has the item "Parity walk" too.
- Everything shown runs on the tests' in-memory fakes, with a fixed clock, and with the theme, the
  language, the text size and the motion setting of the state. No setting of the phone is changed.
- It is absent from a release: `scripts/jest/__tests__/parityWalkExcluded.test.ts` walks what Metro
  would bundle with `--dev false`, with a planted import as the control.

## iOS

There is no lab target on iOS. The Xcode bundle phase refuses any entry but `index.js`: it runs
`ios/scripts/bundle-react-native.sh` through React Native's `with-environment.sh`, which sources
`ios/.xcode.env` and `ios/.xcode.env.local` first, and that script stops the build if `ENTRY_FILE` is
set to anything other than `index.js` or an `index.ios.js` exists, before `react-native-xcode.sh` runs
(MB-093, pinned by `scripts/ios/__tests__/bundlePhase.test.ts`). It also stops the build if any of
`EXTRA_PACKAGER_ARGS`, `CLI_PATH`, `BUNDLE_COMMAND`, `BUNDLE_CONFIG`, `CONFIG_JSON`, `CONFIG_CMD`,
`NODE_ARGS` or `BUNDLE_NAME` is set, if `PROJECT_ROOT` is not this app's root, or if `SKIP_BUNDLING` is
set outside Debug. These refusals are not exhaustive (`NODE_BINARY` and `HERMES_CLI_PATH` are set
legitimately and left alone), so scan the `.ipa` before every App Store Connect upload all the same:
the scan reads the archive itself, whatever built it.

If an iOS lab target is ever added:

- check the iOS `main.jsbundle` the same way (`node scripts/lab/assertLabExcluded.mjs --platform ios`);
- scan the archive's `.ipa` before every App Store Connect or TestFlight upload;
- keep the lab target out of any scheme that is archived for upload.
