# Digest of the Kokonada design prototype (`docs/build-plan/prototype.html`)

Purpose: a shared, grep-able digest so build agents never need to read the 1.1 MB prototype. Everything here was extracted from the prototype's own code (its JavaScript was parsed, not summarised from memory): Hebrew strings are copied verbatim (each was checked to occur character for character in the source), English strings are the prototype's own `EN` dictionary and pattern rules. Built from `prototype.html` of 1,132,086 bytes, 1,442 lines, sha256 starting `d8fd19324e4b6437`. All `L<n>` line numbers refer to that file; if the file changes, re-grep.

## Files

| File | What it holds |
|---|---|
| `screens.md` | one section per key of `V` (the screens): purpose, layout row, variants, fired actions, navigation, sheets opened, all strings Hebrew / English; ends with the shared helpers/constants and the global render layer |
| `sheets.md` | the same for every key of `SH` (bottom sheets and dialogs) |
| `actions.md` | every key of `A`: state it writes, navigation, sheets, toasts, wrappers, who fires it |
| `state.md` | the `S` object: all fields with defaults and writers, the frozen set-plan snapshot, one-shot choices, the offers counter, derived predicates, side-panel controls |

## Counts

| Thing | Count | Where counted |
|---|---|---|
| Screens, keys of `V` | **33** | `const V={` L453, plus `V.genesis=` L979, `V.learned=` L1273, `V.body=` L1337, `V.connect=` L1373, `V.consent=` L1374, `V.receipt=` L1392, and `Object.assign(V,{...})` at L886, L937, L1025, L1147 |
| Sheets and dialogs, keys of `SH` | **56** | `const SH={` L634, `SH.emchg=` L1340, `Object.assign(SH,{...})` at L891, L942, L1011, L1044, L1116, L1159, L1197, L1223, L1280 |
| Actions, keys of `A` | **188** | `const A={` L722, `A.x=` assignments L903-L914 and the wrapper blocks, `Object.assign(A,{...})` at L950, L1050, L1122, L1170, L1207, L1224, L1297, L1351, L1403 |
| State fields `S.<name>` referenced | **311** (63 with a default in `BASE()`, 3 more from `Object.assign(BASE(),{...})`, 245 created lazily) | `state.md` |
| English dictionary keys (`EN`, all `Object.assign(EN,{...})` merged, later wins) | **2437** (of which **323** are placeholders of the form `[English text pending owner approval · ...]`) plus **18** regex rules in `EN_RX` (L1097) and the sentence-splitting rule `EN_SENT` (L1096) | prototype L1082-L1103 |
| String rows in the digest | screens.md 1189 (no English: 200, example-instantiated: 29); sheets.md 542 (no English: 77, example-instantiated: 7); actions.md 141 (no English: 6) | the tables |

Verified at generation time: `grep -c "^## `V\." screens.md` = 33; `grep -c "^## `SH\." sheets.md` = 56; `grep -c "^## `A\." actions.md` = 188. The key lists were also compared with the live objects (`Object.keys(V)`, `Object.keys(SH)`, `Object.keys(A)`) after loading the prototype in a headless browser: identical.

## How the prototype is built (10 lines you need)

- One HTML file, one `<script>` (L233-L1440) wrapped in a block, no framework, no persistence. State is the single object `S` (see `state.md`).
- `render()` (L691, wrapped later at L1105, L1394, L1425) rebuilds `#app` from `V[S.scr]()`, the open sheet `SH[S.sheet]()` and overlays (offline banner, toast). A canvas behind it draws the "pebble" and ink field from `S.taps` and the body palette (`SCN` table = where the pebble sits per screen).
- Every button is `<button data-a="name:arg">`; one click listener (L829) calls `A[name](arg, event)`. `go(screen)` navigates (L720, wrapped at L1077, L1366, L1391). Timers use `later(fn, ms)` and are cancelled by `go()`.
- Hebrew is the base language in the markup (`dir=rtl`). `S.lang==="en"` runs `EN_APPLY()` (L1099) after every render: each text node is replaced by `EN[text]`, else by the first matching `EN_RX` rule, else by `EN_SENT` (sentence by sentence); `aria-label` and `placeholder` attributes are translated from `EN` too; any Hebrew left over shows the badge "Prototype: this screen is not translated yet". Toasts go through `TOASTX` (exact `EN` match only).
- Screens and actions are layered in rounds: later code wraps earlier code (`const _x=A.key; A.key=(...)=>{..._x(...)}`, `V.body` wraps the earlier `V.body`, `go` and `render` are wrapped). The digest documents the final, effective behaviour and names the wrapper lines.
- `docs/build-plan/tests/` holds scripts that drive the prototype through its test hooks (`window.__go`, `__S`, `__act`, `__click` ...; see `state.md` section 5).

### Sections of the script (line map)

| Lines | Content |
|---|---|
| 10-215 | CSS |
| 217-232 | DOM: phone, side panel (jump / conditions / Spotify / mood / body / archive / data-age / font / edge chips) |
| 327-347 | data constants: `TRACKS`, `ARCH`, `ACTS`, `SECT`, `ONB`, `GEN`, `WELL`, `CONSENT`, `DOCS`, `ABOUT`, `MONTHS`, `AGE`, ... |
| 362-368 | state: `BASE()`, `S` |
| 369-420 | palette, pebble scenes (`SCN`), canvas drawing |
| 421-451 | UI helpers: `B()`, `TAB()`, `COACH()`, `MINI()`, `backBar()`, ... |
| 453-632 | `const V`: the first 22 screens |
| 634-686 | `const SH`: the first 21 sheets |
| 688-716 | `render()`, `renderToast()`, `paint()` |
| 722-828 | `const A`: the first actions; click handler L829 |
| 832-874 | side-panel controls (`JUMP`, `COND`, `EDGE`, ...) |
| 875-885 | sizing, loop, `tick()` |
| 886-922 | first extension block: screens `crash`, `update`, `down`, `hcentry`; sheets `glinkacct` ... `spreconn`; wrappers of `A.spotify`, `A.well`, `A.delete`, `A.bioOk` ... |
| 923-1013 | round 9: screens `remote`, `termsno`; sheets `trackfull`, `notme`, `blepick`, `termschg`, `aireport`, `agepk`, `expauth`, `remotewd`; wrappers of `A.plate`, `A.tune`, `A.export` |
| 1014-1080 | round 10: notifications, screen-off tuning, app lock, language |
| 1081-1107 | round 10: English (`EN`, `EN_RX`, `EN_APPLY`) |
| 1108-1135 | round 11 |
| 1136-1226 | round 12 (email code on a new phone, 16-17, Europe) and fixes |
| 1227-1326 | round 13: steer, offers, set plan, end of set, trail, learned; genres |
| 1327-1398 | round 20 group C: moments, withdrawal wrappers, receipt |
| 1399-1440 | round 20 group A, layout fixes, test hooks, `go("splash")` |

(The page-by-page rounds in `dev-spec.md` sections "סבב 15" to "סבב 20" describe decisions; the prototype state described here already contains them. Where `dev-spec.md` and the prototype disagree, the prototype is what this digest documents.)

## How to find a detail in the prototype (grep recipes)

Run from `docs/build-plan/`; the file has 1,442 lines but L1082 (the `EN` dictionary) alone is 685 KB and a few others are over 10 KB, so always add `-o` with a bounded context, for example `grep -n -o -E ".{0,80}needle.{0,120}" prototype.html`.

| Need | Pattern |
|---|---|
| A screen `V.<k>` | `grep -n -E "^ ?<k>:\(\)=>" prototype.html` (defined in the literal), then `grep -n "V\.<k>=" prototype.html` and `grep -n "const _[a-z]*=V\.<k>" prototype.html` for the later replacement/wrapper |
| A sheet `SH.<k>` | `grep -n -E "^ ?<k>:\(\)=>" prototype.html`; some are inside `Object.assign(SH,{` blocks, so also `grep -n -o -E "[ ,{]<k>:\(\)=>" prototype.html` |
| An action `A.<k>` | definition `grep -n -o -E "(^ |[ ,{])<k>:[a-z(]" prototype.html` and `grep -n "A\.<k>=" prototype.html`; wrappers `grep -n "const _[a-zA-Z0-9]*=A\.<k>;"`; every button that fires it `grep -n -o -E "B\(.<k>[:'\"]|data-a=.<k>" prototype.html` |
| Everything that opens a sheet | `grep -n -o -E "sheet:<k>|S\.sheet=.<k>" prototype.html` |
| Where a state field is written / read | `grep -n -o -E "S\.<field>\s*(=[^=]|\+\+|--)" prototype.html` / `grep -n -o "S\.<field>" prototype.html` |
| A Hebrew string | `grep -n -o -F "<exact text>" prototype.html` (if the text has `'`, the source shows `\'`) |
| Its English | the `EN` keys are JSON-quoted: `grep -n -o -E "\"<hebrew>\": ?\"[^\"]*\"" prototype.html` (an exact key); for patterns open `EN_RX` at L1097 |
| Which screens a pebble scene belongs to | `grep -n -o -E "SCN(\.[a-z]+=|=\{)" prototype.html` (the table is at L388; later `SCN.x=[...]` lines add screens) |
| All round-N changes | the `// ---------- round N` comment lines listed above |
| Machine-checkable key lists | open the prototype in a browser and run `window.__K()` (keys of `V` and `SH`) and `window.__A()` (keys of `A`) |

## Dynamic action arguments (`key:{expr}`)

The screens fire actions such as `tab:{k}`; the argument domains are:

| Action and argument | Values at runtime |
|---|---|
| `tab:{k}` | `session`, `body`, `archive` (the bottom bar, `TAB()`) |
| `act:{a}` | `ACTS`: מנוחה, הליכה, ריצה, אימון, בדרך (context chips in `SH.context`) |
| `pickm:{i}` | index into the mood list `PICKL()` of `SH.pick` (0-based) |
| `setlen:{m}` | `20`, `40`, `60` (minutes; `[20,40,60].map`) |
| `advset:{k}` | `0`-`4`: index into `ADV` (קרוב מאוד, קרוב, באמצע, מגוון, מגוון מאוד) |
| `dir:{k}` | `auto`, `stay`, `down`, `up` (keys of `DIRS`) |
| `glike:{k}` `gno:{k}` `gset:{k}` | keys of `GENR` (15 genres: pop, rock, indie, elec, hiphop, rnb, jazz, class, amb, folk, isr, mizr, latin, metal, world) |
| `forget:{i}` | index of a learned row (`LRN`) |
| `pmom:{i}` | index of a pending moment (`S.pending`) |
| `moment:{a.id}`, `mdel:{a.id}`, `retune:{a.id}`, `mwhy:{a.id}` | the id of an `ARCH` or `S.myMoms` entry (`a1`, `p<n>`, `m<n>`, ...) |
| `fit:{k}` | `yes`, `part`, `no` (כן / חלקית / לא, `FITN`) |
| `whyc:{k}` | `soft` (רך מדי), `live` (חי מדי), `style` (לא הסגנון), keys of `WHY` |
| `airk:{k}` | `off` (פוגעני), `wrong` (לא נכון), `other` (אחר), in `SH.aireport` |
| `agesel:m` `agesel:y` `agem:{i+1}` `agey:{y}` | `agesel` opens the picker for month or year; `agem` 1-12 (the month); `agey` the birth year |
| `setlang:{k}` | `sys`, `he`, `en` (`LANGN`) |
| `remtime:{h}` | `09:00` בוקר, `13:00` צהריים, `20:00` ערב (`V.notif`) |
| `lockafter:{k}` | `now` (מיד), `1` (אחרי דקה), `5` (אחרי 5 דק׳) in `V.you` |
| `steer:-1` / `steer:1` | softer / livelier from the next track |
| `coach:skip` / `coach:next` | first-run coach bubble |
| `go:{S.docBack}` | back target of `V.doc` (the screen that opened the document) |
| `doc:<k>` | `privacy`, `terms`, `licenses`, `a11y` (keys of `DOCS`) |
| `open:<screen>` | widget / shade taps (`A.open`, L1067): `session`, `archive`, `playing`; goes through `applock` when the lock is on |

## English in the prototype: what is and is not there

- A `—` in a table means the prototype has **no English** for that exact text (no `EN` key and no matching rule). It is a real gap of the prototype (it would show "Prototype: this screen is not translated yet"), not a gap of the digest. For a text with `{}` it can also mean the digest could not instantiate an `EN_RX` pattern: grep `EN_RX` (L1097). Where an `EN` key instantiates the placeholder text, the cell shows `e.g. «example Hebrew» → English`.
- 323 `EN` values are placeholders `[English text pending owner approval · ...]` (legal copy: consent, privacy, rights); they are copied as is.
- Strings that contain no Hebrew letter are not in the tables: `Kokonada`, Spotify brand button texts (`OPEN SPOTIFY`, `GET SPOTIFY FREE`), `Premium`, bpm units, the English badge. Search the screen section's source line for them.
- Texts shown by the prototype itself as placeholders in square brackets, e.g. `[תאריך ושעה]`, `[N]`, `[כתובת לפניות פרטיות]`, are legal or data placeholders still to be filled; they are part of the copy as the prototype has it.

## Prototype-only entry points

Some screens and sheets are reached only from the side panel (the tester's controls), not from a button in the app: screen `crash` (chip `crash`), `update` (chip `mustUpdate`), `down` (chip `srvDown`, only when no set is playing; with a set playing it sets `S.srvDownMode` instead), `hcentry` (chip `hcEntry`), `remote` (chip `remote`, cycling `deleted`, `out`, `other`, `wd`), `widget`, `lock`, `shade` (these three are OS illustrations, jump chips only), sheet `polchg` (chip `polChg`), `remotewd` (chip `remote`, kind `wd`), `adult` (chip `turned18`), `expired` (edge chip `expired`). The `Reached from` / `Opened by` lines in the sections list only in-app triggers.

## UNCLEAR (not settled by the digest; the grep that would settle it)

1. **Actions with no reference anywhere in the script by key** (dead code, or reached only through a computed name or a test hook): `bgjob`, `remind`, `moodonly`, `_cn`, `nolyr`, `skipx`, `devsout`, `hcbgok`. Settle with `grep -n -o -E ".{0,60}'<key>'" prototype.html` and `window.__A()`. (`retrysave` is fired by the `render()` overlay at L693, not by a screen; `bgcont`, `hcbgno`, `sucheck` are called only from other actions.)
2. **`NEWSET()` (L1363) has no caller**: the plan snapshot is created only by `STARTSET()` and `A.lastset`. Settle with `grep -n "NEWSET" prototype.html`.
3. **Strings assembled at runtime from non-literal parts** (`{}` in the tables) show only their literal fragments; the exact sentence depends on state (for example `LOGOUT()` L931 builds one long sentence from fragments). Settle by reading the function named in the section or driving it with `window.__go(screen, {state})`.
4. **English for `{}` texts**: the `—` on a row with `{}` may be a pattern the digest could not instantiate (see above). Settle with `grep -n -o -E "EN_RX=.{0,200}" prototype.html` and reading the 18 rules at L1097.
5. **Purpose lines** are written for this digest from the code and strings; two are inferences worth checking against `dev-spec.md`: `V.teen` (settings page for ages 16-17 and, after turning 18, "ההגדרות מלפני גיל 18") and `V.hcentry` (entry from Health Connect's rationale intent). Settle with `grep -n "hcEntry\|turned18" prototype.html`.
6. **Sheet presentation (dialog vs bottom sheet)** was read from the `class="dialog"` / `class="sheet"` markers in the source; `logout` is built by `LOGOUT()` and is presented centred because `render()` lists it (L692), its inner markup is in `LOGOUT()` at L931.
7. **Screens reached only by wrapped names**: `onb` is entered by `go()`'s splash timer (`S.scr="onb"` L721), and `body` by the bottom bar `tab:body`; the automatic "Reached from" computation does not see those two, so their sections say none. They are not dead.
8. **Mood-colour palette and canvas drawing** (`MOODS`, `palAt`, `field`, `pebble`) are not digested: they are visual maths, not behaviour. For tokens use `dev-spec.md` ("טוקנים של צבע") and read L253-L420.

