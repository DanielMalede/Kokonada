# State: the prototype's `S` object

Digest of every field of the one mutable object `S` that drives the whole prototype (`S.scr` picks the screen from `V`, `S.sheet` picks the sheet from `SH`, actions in `A` mutate it, `render()` redraws from it). Nothing is persisted: the prototype never touches `localStorage`, `sessionStorage` or IndexedDB, so a page reload is a full reset.

## 1. Where state lives, and how it is reset

- Created at L364: `let S=Object.assign(BASE(),{light:false,offline:false,reduced:<prefers-reduced-motion>})`. `BASE()` (L363) is a function that returns the defaults of **63 fields**; `go("splash")` then adds `rcptBack` and `myMoms` at start-up. Every other field (about 245 of them) is created lazily by the first write and is `undefined` before that. Total distinct `S.<name>` fields referenced anywhere in the script: **311** (63 with a default, 3 more from the `Object.assign`, the rest lazy).
- `go(scr, extra)` (L720) is the only navigation function: `clearTimers()`; `Object.assign(S,{sheet:null},extra||{})`; leaves `afterMode` (restoring `S.taps` from `S._tb`); remembers `S.youBack` when entering `you` from `session|playing|body|archive|receipt`; schedules `START_OFFER` 5 s after entering `playing` when `S._pendStart`; `S.prev=S.scr; S.scr=scr`; on `splash` queues the 0.6-1.5 s auto-advance (to `delpend` if `S.delPend`; for `S.returning` it sets `health=!wdPend, spotOk=true, spotify="ok"`, clears taps and goes to `session`; else `S.scr="onb"`); then `render()`. It is wrapped three more times: L1077 (entering `applock` sets `S.appLock=true` and `S._lockFrom`; after `playing` with a set and a heart-rate source it may open the `bgintro` sheet once, guarded by `S._bgAsked`), L1366 (turns `S._pendPlan` into the frozen set plan, section 4.1) and L1391 (`S.rcptBack=false` unless going to `receipt`). `render()` is wrapped at L1105 (English pass, clears `bgTune` without consent), L1394 (`MOMSYNC()` then the age-picker scroll) and L1425 (layout fixes for 130%/200% text).
- Resets: the side-panel chip "התחלה מחדש" does `S=Object.assign(BASE(),{light:S.light}); go("splash")`. `A.logout` rebuilds `S` from `BASE()` keeping only `lang, appLock, airQ, light, offline, reduced, coachDone, firstRun, wdPend, wdAt, mq, ntfPerm, mqAcct`. `A.delnow` (account deleted) keeps only `lang, ntfPerm, light, offline, reduced, coachDone, firstRun`. Both then set `S.scr="age"` and `S.endNote` ("יצאת מהחשבון. הרגעים שכבר עלו שמורים בו." / "החשבון נמחק.") and call `render()`.
- `S.lang` has no default (`undefined` = Hebrew). `S.lang==="en"` mirrors the layout (`dir=ltr`), runs `EN_APPLY()` after each render and mirrors the pebble x. `A.setlang` writes it (values `sys|he|en`; `sys` follows the phone).
- `S.light` toggles the day palette (`body.lt`); `S.offline` is the connectivity flag the whole UI reads (offline banners, queued saves); `S.reduced` is reduced motion; `S.srvDownMode` is "server not answering" (a different flag from `offline`; side-panel chip `srvDown`).

## 2. Fields with a default (`BASE()`, plus the three set when `S` is created)

| Field | Default | Values compared with in code | Written by (A keys, helpers, top-level code) | Read in (number of distinct screens, actions or helpers) |
|---|---|---|---|---|
| `gLike` | `[]` |  | `A.glike` | 4 |
| `gNo` | `[]` |  | `A.gno` | 4 |
| `gSet` | `null` |  | `A.retune`, `A.gno`, `A.gset`, `A.gsetclr`, `NEWSET`, `STARTSET` | 8 |
| `coachAck` | `0` |  | `A.coach` | 1 |
| `coachDone` | `false` |  | `A.savem`, `A.coach` | 5 |
| `setLen` | `40` | `20` `60` | `A.setlen` | 9 |
| `noLyrics` | `false` |  | `A.nolyr` | 1 |
| `skipExplicit` | `false` |  | `A.skipx` | 1 |
| `shareWord` | `false` |  | `A.sword`, `A.shareopen` | 2 |
| `firstRun` | `true` |  | `A.savem`, `A.tune`, `top-level L869`, `A.genplay` | 3 |
| `hcMissing` | `false` |  | `top-level L865` | 2 |
| `btOff` | `false` |  | `top-level L866` | 2 |
| `remind` | `false` |  | `A.remind`, `A.ntfallow`, `A.remind2`, `A.remoff` | 7 |
| `archTab` | `"moments"` | `moments` `insights` | `A.atab`, `top-level L848` | 1 |
| `scr` | `"splash"` | `body` `genesis` `session` `music` `you` `splash` `playing` `email` `archive` `receipt` … | `go`, `A.delnow`, `A.logout`, `A.delete`, `top-level L844` | 44 |
| `onb` | `0` | `2` | `A.onbnext`, `top-level L841`, `BACK` | 3 |
| `taps` | `[]` |  | `go`, `A.pickm`, `A.savem`, `A.plate`, `A.undo`, `A.clear`, `A.mdelgo`, `A.retune`, `top-level L839`, `top-level L840`, `top-level L844`, `top-level L851`, `top-level L853`, `top-level L860` … (+10) | 31 |
| `hasMood` | `false` |  | `go`, `A.pickm`, `A.plate`, `A.retune`, `top-level L839`, `top-level L840`, `top-level L844`, `top-level L851`, `top-level L860`, `top-level L862`, `top-level L999`, `top-level L1004`, `top-level L1008`, `top-level L1134` … (+4) | 1 |
| `act` | `null` |  | `A.act`, `A.retune` | 6 |
| `note` | `""` |  | `top-level L831` | 2 |
| `health` | `false` |  | `go`, `A.delundo`, `A.moodonly`, `A.glink`, `A.hcdiscgo`, `A.gcheck`, `A.gdiscgo`, `A.osAllow`, `A.wdnext`, `A.delete`, `top-level L838`, `top-level L844`, `top-level L853`, `top-level L863` … (+14) | 25 |
| `spotify` | `"none"` | `expired` `ok` `none` `nopremium` | `go`, `A.spgo`, `A.spotoff`, `A.well`, `top-level L837`, `top-level L844`, `top-level L846`, `top-level L851`, `top-level L853`, `inApp`, `top-level L999`, `top-level L1004`, `top-level L1005`, `top-level L1006` … (+1) | 9 |
| `spotOk` | `false` |  | `go`, `A.spgo`, `A.spotoff`, `top-level L837`, `top-level L844`, `top-level L846`, `top-level L851`, `top-level L853`, `inApp`, `top-level L999`, `top-level L1004`, `top-level L1005`, `top-level L1006`, `top-level L1324` | 15 |
| `set` | `false` |  | `A.lastset`, `A.spotoff`, `A.tune`, `A.mdelgo`, `A.delete`, `top-level L839`, `top-level L844`, `top-level L846`, `top-level L862`, `A.genplay`, `top-level L998`, `top-level L1004`, `top-level L1132`, `top-level L1324` | 25 |
| `playing` | `true` |  | `A.lastset`, `A.tune`, `A.pp`, `A.mdelgo`, `A.delete`, `A.genplay`, `top-level L998`, `top-level L1324`, `A.spotoff` | 3 |
| `pos` | `72` |  | `A.lastset`, `A.tune`, `A.next`, `A.prev`, `tick`, `A.genplay`, `NEWSET`, `STARTSET` | 4 |
| `ti` | `0` |  | `A.next`, `A.prev`, `tick`, `NEWSET`, `STARTSET`, `A.lastset` | 7 |
| `sheet` | `null` | `exp` `logout` `withdraw` `del` `expired` `spotoff` `agewd` `photodeny` `gdisc` `hcdisc` … | `go`, `A.agewdgo`, `A.pwgo`, `A.pwforgot`, `A.relogin`, `A.spotify`, `A.spgo`, `A.spotoff`, `A.ble`, `A.hclink`, `A.glink`, `A.hcdiscgo`, `A.gcheck`, `A.gcancel` … (+79) | 19 |
| `wdStep` | `0` |  | `A.sheet`, `A.wdnext`, `BACK` | 2 |
| `moment` | `null` |  | `A.moment`, `A.mdel` | 5 |
| `gen` | `0` |  | `A.tune`, `BACK` | 1 |
| `whyOpen` | `false` |  | `A.why` | 2 |
| `submitting` | `false` |  | `A.consentYes` | 2 |
| `ble` | `""` |  | `A.ble`, `top-level L866` | 1 |
| `syncing` | `false` |  | `A.resync` | 1 |
| `fieldOn` | `true` |  | `A.field` | 3 |
| `adv` | `2` |  | `top-level L831`, `A.advset` | 3 |
| `archState` | `"list"` | `loading` `error` `empty` `few` `list` | `A.archretry`, `top-level L848` | 2 |
| `bodyI` | `0` | `0` | `top-level L853` | 8 |
| `consentFrom` | `"connect"` | `connect` | `A.consent`, `A.hclink`, `top-level L841`, `top-level L868` | 6 |
| `youBack` | `"session"` |  | `go`, `top-level L829` | 1 |
| `hr` | `62` |  | `tick` | 4 |
| `prev` | `null` |  | `go` | 1 |
| `age` | `"min"` | `old` `live` `hours` | `top-level L870`, `top-level L872` | 9 |
| `bleOn` | `false` |  | `A.ble`, `A.bleoff`, `A.wdnext`, `A.delete`, `top-level L866`, `top-level L867`, `top-level L870`, `top-level L872`, `top-level L998`, `top-level L1003`, `top-level L1324` | 18 |
| `bleTry` | `0` |  | `A.ble`, `A.blepicked` | 1 |
| `hcDenied` | `false` |  | `A.osAllow`, `A.osDeny`, `top-level L864` | 4 |
| `hcPartial` | `false` |  | `top-level L844`, `top-level L863` | 2 |
| `consentErr` | `false` |  | `A.consentNo`, `A.consentYes` | 1 |
| `signBusy` | `false` |  | `A.google` | 1 |
| `signErr` | `false` |  | `A.google`, `top-level L844`, `top-level L859` | 1 |
| `failSign` | `false` |  | `top-level L859` | 3 |
| `failGen` | `false` |  | `top-level L860` | 2 |
| `genFail` | `false` |  | `A.lastset`, `A.tune`, `A.savemg` | 3 |
| `playState` | `"ok"` | `end` `fail` `buffer` `device` `spclosed` `acct` `ext` | `A.resume`, `A.tune`, `top-level L844`, `top-level L862`, `A.genplay`, `top-level L1132`, `SETEND`, `top-level L1324` | 17 |
| `delState` | `""` | `busy` `fail` | `A.sheet`, `A.delete` | 4 |
| `wdErr` | `false` |  | `A.sheet`, `A.wdnext` | 0 |
| `terms` | `false` |  | `A.terms`, `top-level L859` | 4 |
| `bm` | `""` |  | `A.agem` | 4 |
| `by` | `""` |  | `A.agey` | 5 |
| `garmin` | `"none"` | `ok` `waiting` `expired` `unconf` `linking` `denied` `failed` `noreturn` `none` | `A.glink`, `A.gcheck`, `A.gcancel`, `A.gdiscgo`, `A.wdnext`, `top-level L844`, `top-level L998` | 11 |
| `gModel` | `"Forerunner 265"` |  |  | 1 |
| `consentIntent` | `""` | `garmin` | `A.hclink`, `A.glink` | 1 |
| `light` | `false` (added in `Object.assign(BASE(),{…})`, L364) |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 13 |
| `offline` | `false` (added in `Object.assign(BASE(),{…})`, L364) |  | `top-level L844`, `A.delete`, `A.tune`, `top-level L999`, `control:COND chip (toggle `S[k]=!S[k]`)` | 54 |
| `reduced` | `!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)` (OS setting) (added in `Object.assign(BASE(),{…})`, L364) |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 7 |

## 3. Fields created lazily (no default: `undefined` until first written)

Not in `BASE()`. A read of one of these before its first write sees `undefined` (falsy). Names starting with `_` are internal flags. Fields that no code path writes are prototype switches flipped from the side panel (see section 6), or set by the test hooks (`window.__go(k,o)` does `Object.assign(S,o)`).

| Field | Values compared with in code | Written by | Read in (number of distinct screens, actions or helpers) |
|---|---|---|---|
| `_afterNtf` | `bg` | `A.ntfask`, `A.ntfno`, `A.ntfallow`, `A.ntfdeny`, `A.remind2`, `A.ntfreq`, `A.ntfsetr`, `A.bgyes` | 5 |
| `_bgAsked` |  | `top-level L1077`, `top-level L1105` | 1 |
| `_bioFor` | `exp` `unlock` `lockon` `lockoff` | `A.close`, `A.export`, `A.bioOk`, `A.bioNo`, `BACK`, `A.applock`, `A.unlock` | 3 |
| `_bioOk` |  | `A.delete`, `A.bioOk` | 1 |
| `_blePicked` |  | `A.ble`, `A.blepicked` | 1 |
| `_capNote` |  | `TB`, `A.offerok`, `RESETSET` | 2 |
| `_ck` | `null` | `top-level L1008` | 1 |
| `_dc` |  | `A.delchk` | 1 |
| `_el` |  | `tick`, `RESETSET` | 1 |
| `_emOld` |  | `A.emok` | 0 |
| `_expOk` |  | `A.export`, `A.bioOk`, `A.expauthok`, `A.subk` | 1 |
| `_f1For` |  | `F1`, `A.bioOk`, `A.bioNo` | 2 |
| `_f1Ok` |  | `A.delete`, `A.bioOk`, `A.subk` | 3 |
| `_f1Then` |  | `F1` | 2 |
| `_gc` |  | `top-level L844` | 1 |
| `_gl` |  | `A.glinkgo` | 1 |
| `_gm` |  | `top-level L999` | 1 |
| `_hc` |  | `top-level L844` | 1 |
| `_hi` |  | `top-level L1001` | 1 |
| `_j` |  | `top-level L838` | 1 |
| `_lastPlan` |  | `STARTSET` | 1 |
| `_locOk` |  | `A.blelocok` | 1 |
| `_lockFrom` | `applock` | `A.open`, `top-level L1077` | 1 |
| `_momN` |  | `MOMSYNC`, `A.savem` | 2 |
| `_offerSeen` |  | `A.bgstop`, `OFFCOUNT`, `PURGEHR`, `TB`, `A.offerok`, `top-level L1322`, `top-level L1324`, `RESETSET`, `START_OFFER` | 3 |
| `_pTaps` |  | `SYNCP`, `A.savem` | 2 |
| `_pc` |  | `top-level L844` | 1 |
| `_pendPlan` |  | `A.tune`, `top-level L1366`, `A.lastset` | 1 |
| `_pendStart` |  | `top-level L998`, `SETEND`, `PURGEHR`, `TB`, `top-level L1322`, `RESETSET`, `STARTSET`, `START_OFFER` | 2 |
| `_recOk` |  | `A.spotify`, `A.spreconngo` | 1 |
| `_rm` |  | `top-level L997` | 1 |
| `_sc` |  | `top-level L844`, `A.sucheck` | 2 |
| `_suOk` |  | `SUGATE`, `A.sucheck`, `top-level L1189` | 3 |
| `_tb` |  | `A.after`, `RESETSET` | 3 |
| `acct` | `email` | `A.esubmit`, `A.ecode`, `A.google`, `top-level L844` | 14 |
| `acctEmail` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `afterDone` |  | `A.aftersave`, `RESETSET` | 3 |
| `afterMode` |  | `go`, `A.after`, `A.aftersave`, `A.aftercancel`, `RESETSET` | 4 |
| `afterTaps` |  | `A.aftersave`, `RESETSET` | 2 |
| `ageOk` |  | `A.agec` | 2 |
| `agePk` | `y` | `A.agem`, `A.agesel`, `BACK` | 3 |
| `airK` |  | `A.airk`, `A.airsend` | 1 |
| `airQ` |  | `top-level L844`, `A.airsend` | 2 |
| `appLock` |  | `A.bioOk`, `top-level L1077`, `top-level L1105` | 11 |
| `authExp` |  | `A.esubmit`, `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `baseForm` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `bgJob` |  | `top-level L844`, `control:COND chip (toggle `S[k]=!S[k]`)` | 0 |
| `bgKilled` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 3 |
| `bgNote` |  | `top-level L844` | 1 |
| `bgStopped` |  | `A.bgstop`, `RESETSET` | 1 |
| `bgTune` | `null` | `A.bgyes`, `A.bgno`, `A.bgtog`, `top-level L1105` | 5 |
| `bleLost` |  | `A.bleoff`, `top-level L867`, `top-level L1003` | 6 |
| `bleLostBg` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `bleRe` |  | `top-level L1003`, `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `bleReCond` |  | `top-level L1003` | 0 |
| `bleRef` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `bleWarm` |  | `MOMSYNC`, `control:COND chip (toggle `S[k]=!S[k]`)` | 6 |
| `chanOff` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `clk` | `14:20` | `top-level L1008`, `control:COND chip (toggle `S[k]=!S[k]`)` | 4 |
| `clkOn` |  | `top-level L1008` | 0 |
| `consentGiven` |  | `A.delundo`, `A.consentYes`, `A.wdnext`, `top-level L844`, `top-level L998`, `top-level L1000`, `top-level L1225`, `top-level L1324` | 13 |
| `consentV1` |  | `top-level L868` | 5 |
| `crash` |  | `A.crashre`, `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `cur` |  | `A.fitask`, `top-level L1323`, `NEWSET`, `STARTSET`, `A.lastset`, `MOMSYNC`, `top-level L1396` | 7 |
| `delBusy` |  | `A.delnow`, `top-level L844` | 1 |
| `delChk` | `done` `unknown` | `A.delchk` | 2 |
| `delErr` | `fail` | `A.delnow`, `top-level L844` | 1 |
| `delFromAge` |  | `A.agewdgo`, `A.delundo` | 1 |
| `delPend` |  | `A.delundo`, `A.delete` | 5 |
| `delPw` |  | `A.delete` | 2 |
| `delPwErr` | `wrong` `lock` | `A.delete` | 1 |
| `delTries` |  | `A.delete` | 1 |
| `dir` |  | `A.retune`, `A.dir` | 4 |
| `dirSoft` |  | `PURGEHR`, `A.offerok`, `RESETSET` | 2 |
| `diskFull` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 7 |
| `doc` | `what` | `A.doc` | 1 |
| `docBack` |  | `A.doc` | 2 |
| `downBusy` |  | `A.downretry` | 1 |
| `eBusy` |  | `A.emailgo`, `A.emode`, `A.esubmit`, `A.ecode` | 4 |
| `eCd` |  | `codeStep`, `top-level L1007` | 2 |
| `eCode` | `123456` | `codeStep`, `A.estep`, `A.ecode`, `A.notmego` | 3 |
| `eEmail` |  | `A.pwforgot`, `A.erelog`, `top-level L1007`, `A.emok`, `A.notmego` | 14 |
| `eErr` | `lost` `offline` | `codeStep`, `A.pwforgot`, `A.erelog`, `A.emailgo`, `A.emode`, `A.estep`, `A.esubmit`, `A.ecode`, `A.eresend`, `A.notmego`, `top-level L1397` | 2 |
| `eExpired` |  | `A.eresend`, `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `eFb` |  | `A.pwforgot`, `A.erelog`, `A.emailgo`, `A.emode`, `A.esubmit`, `A.ecode`, `A.notmego` | 1 |
| `eLastMail` |  | `codeStep` | 1 |
| `eLimit` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 3 |
| `eLockMail` |  | `A.pwforgot`, `A.erelog`, `A.eback`, `A.emailgo`, `A.esubmit`, `A.notmego` | 1 |
| `eLockedCode` |  | `codeStep`, `A.ecode` | 1 |
| `eMode` | `reset` | `A.pwforgot`, `A.erelog`, `A.emailgo`, `A.emode`, `A.esubmit`, `A.ecode`, `top-level L1007`, `top-level L1009`, `A.notmego` | 4 |
| `eNpw` |  | `A.esubmit`, `A.ecode` | 2 |
| `ePw` |  | `A.erelog`, `A.esubmit` | 2 |
| `ePwShow` |  | `A.epwshow` | 3 |
| `eRestore` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `eRet` |  | `A.pwforgot`, `A.erelog`, `A.eback`, `A.emailgo`, `A.esubmit`, `A.notmego` | 3 |
| `eSends` |  | `codeStep` | 2 |
| `eStale` |  | `A.eresend`, `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `eStep` | `code` | `codeStep`, `A.pwforgot`, `A.erelog`, `A.emailgo`, `A.emode`, `A.estep`, `A.esubmit`, `A.ecode`, `top-level L1007`, `top-level L1009` | 3 |
| `eTries` | `1` | `codeStep`, `A.ecode` | 2 |
| `eUnver` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `eUnverNote` |  | `A.esubmit` | 2 |
| `eWrong` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 4 |
| `ecBusy` |  | `A.emgo`, `A.emok`, `A.sheet` | 3 |
| `ecCode` |  | `A.emgo`, `A.emok`, `A.emback`, `A.sheet` | 2 |
| `ecCur` |  | `A.emok`, `A.sheet` | 2 |
| `ecErr` |  | `A.emgo`, `A.emok`, `A.emback`, `A.sheet` | 1 |
| `ecNew` |  | `A.sheet` | 3 |
| `ecStep` |  | `A.emgo`, `A.emok`, `A.emback`, `A.sheet` | 1 |
| `enLang` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `endNote` |  | `A.delnow`, `A.agego`, `A.relogin`, `A.logout`, `A.delete`, `top-level L844` | 1 |
| `expState` | `ready` `fail` `busy` | `A.export`, `A.expgo`, `A.expsave`, `A.expshare` | 3 |
| `extKind` | `long` `out` | `top-level L1132` | 2 |
| `extPause` |  | `top-level L1132`, `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `fieldFail` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `fitAns` | `part` `no` | `A.fit`, `A.fitedit`, `RESETSET` | 5 |
| `fitAnsVol` |  | `A.fit`, `RESETSET` | 0 |
| `fitSkip` |  | `A.fitask`, `control:COND chip (toggle `S[k]=!S[k]`)` | 5 |
| `fitVol` |  | `A.fitask`, `RESETSET` | 1 |
| `fs130` |  | (no writer found in code; set via test hook `__go` or never) | 1 |
| `fs200` |  | (no writer found in code; set via test hook `__go` or never) | 2 |
| `gDenied` |  | `A.glink`, `top-level L844` | 1 |
| `gDeny` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `gDiscFail` |  | (no writer found in code; set via test hook `__go` or never) | 1 |
| `gErr` | `noreturn` `unconf` `failed` | `top-level L844` | 2 |
| `gLink` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `gLinked` |  | `A.glinkgo`, `A.gunlinkgo` | 1 |
| `genCycle` |  | `top-level L999`, `control:COND chip (toggle `S[k]=!S[k]`)` | 0 |
| `genMode` |  | `top-level L999` | 2 |
| `genReady` |  | `A.tune`, `A.genplay` | 3 |
| `genSlow` |  | `A.tune` | 1 |
| `genWhy` | `off` | `A.tune` | 1 |
| `glBusy` |  | `A.sheet`, `A.glinkgo` | 2 |
| `glCycle` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `glErr` |  | `A.sheet`, `A.glinkgo` | 1 |
| `guardOff` |  | `A.guard` | 2 |
| `hc` | `false` `null` | `A.glink`, `A.hcdiscgo`, `A.osAllow`, `A.wdnext`, `top-level L844`, `top-level L998` | 2 |
| `hcBg` |  | `A.hcbgok`, `A.hcbgno` | 0 |
| `hcEntry` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `hcGone` |  | `A.hcagain`, `control:COND chip (toggle `S[k]=!S[k]`)` | 7 |
| `hcImport` | `run` `part` `d30` | `top-level L1001`, `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `hcSt` | `update` `unsupported` `partial` `throttled` | `top-level L844` | 3 |
| `hcStale` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `ilOnly` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `kbd` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `lang` | `en` | `A.setlang`, `top-level L1078` | 19 |
| `lastMood` |  | `A.pickm`, `A.savem`, `A.plate`, `A.undo`, `A.clear` | 1 |
| `loading` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `lockAfter` |  | `A.lockafter`, `A.bioOk` | 2 |
| `lockGone` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 3 |
| `lrnGone` |  | `A.forget` | 2 |
| `lrnReset` |  | `A.lrnresetgo` | 1 |
| `mdForget` | `false` | `A.mdforget` | 3 |
| `mdKeepOpen` |  | `A.mdkeep` | 2 |
| `mdelBusy` |  | `A.mdel`, `A.mdelgo` | 2 |
| `mdelErr` |  | `A.mdel`, `A.mdelgo` | 2 |
| `mgone` |  | `A.mdelgo` | 7 |
| `minor` |  | `A.agego`, `top-level L1191`, `control:COND chip (toggle `S[k]=!S[k]`)` | 14 |
| `momOld` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `mq` |  | `A.mqretry`, `A.mdelgo`, `top-level L844` | 5 |
| `mqAcct` | `other` | `top-level L844` | 2 |
| `musicOut` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `mustUpdate` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `myMoms` |  | `MOMSYNC`, `A.savem` | 3 |
| `nav3` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 3 |
| `netCycle` |  | `top-level L1133`, `control:COND chip (toggle `S[k]=!S[k]`)` | 0 |
| `netKind` | `captive` `clock` `maint` | `top-level L1133` | 2 |
| `newPhone` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 9 |
| `noBlur` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `noLearn` |  | `A.nolearn`, `NEWSET`, `STARTSET` | 8 |
| `noLock` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 5 |
| `noMail` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `ntfDenied` |  | `A.ntfallow`, `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `ntfPerm` |  | `A.ntfallow`, `A.ntfdeny` | 5 |
| `ntfReq` | `false` | `A.ntfreq` | 2 |
| `ntfSet` | `false` | `A.ntfsetr` | 2 |
| `offer` |  | `A.delete`, `top-level L998`, `A.bgstop`, `SETEND`, `PURGEHR`, `TB`, `A.offerok`, `A.offerno`, `top-level L1322`, `top-level L1324`, `RESETSET`, `START_OFFER`, `control:COND chip (toggle `S[k]=!S[k]`)` | 5 |
| `offerDir` | `dirUp` `down` `up` | `top-level L1324`, `RESETSET`, `START_OFFER` | 7 |
| `offerN` | `2` | `OFFCOUNT`, `top-level L1324`, `RESETSET` | 8 |
| `offerNo` |  | `TB`, `A.offerno`, `RESETSET` | 4 |
| `oldAndroid` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `pcBusy` |  | `A.pwgo` | 1 |
| `pcCur` |  | `A.pwgo` | 1 |
| `pcCurShow` |  | `A.pcshow` | 2 |
| `pcErr` |  | `A.pwgo` | 1 |
| `pcNew` |  | `A.pwgo` | 2 |
| `pending` | `1` | `A.savem`, `A.pmdel`, `top-level L844`, `SYNCP` | 8 |
| `photoDeny` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `pmIdx` |  | `A.pmom` | 0 |
| `polChg` |  | `top-level L844`, `control:COND chip (toggle `S[k]=!S[k]`)` | 0 |
| `preDel` |  | `A.agewdgo`, `A.delete` | 1 |
| `pubBuild` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `rcptBack` |  | `A.mwhy`, `top-level L1391` | 1 |
| `readyMs` |  | (no writer found in code; set via test hook `__go` or never) | 1 |
| `remTime` |  | `A.ntfallow`, `A.remind2`, `A.remtime` | 4 |
| `remote` |  | `top-level L997`, `control:COND chip (toggle `S[k]=!S[k]`)` | 0 |
| `remoteKind` |  | `top-level L998` | 1 |
| `restored` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `returning` |  | `top-level L1008`, `control:COND chip (toggle `S[k]=!S[k]`)` | 3 |
| `saver` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `setFrom` |  | `A.lastset`, `A.mdelgo`, `A.retune` | 2 |
| `shareDate` |  | `A.sdate` | 2 |
| `shifts` |  | `PURGEHR`, `A.steer`, `A.offerok`, `RESETSET` | 5 |
| `signKind` |  | `top-level L844` | 2 |
| `spDenied` |  | `A.spotify`, `A.spgo`, `A.spnomusic` | 1 |
| `spDeny` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `spMarked` |  | `A.spreconngo`, `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `spNoAns` |  | `A.spgo` | 1 |
| `spNotListed` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `spRevoked` |  | `A.spreconngo`, `control:COND chip (toggle `S[k]=!S[k]`)` | 4 |
| `spSlow` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `spWait` |  | `A.spotify`, `A.spgo` | 1 |
| `spotOff` |  | `top-level L844`, `A.spotoff` | 2 |
| `sr` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `srvDown` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `srvDownMode` |  | `top-level L844`, `A.downretry`, `A.downgo` | 13 |
| `srvFail` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 6 |
| `staleAt` |  | (no writer found in code; set via test hook `__go` or never) | 1 |
| `staleSet` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `steerIdx` | `null` | `TB`, `A.steer`, `RESETSET` | 1 |
| `steerLast` |  | `A.steer`, `RESETSET` | 3 |
| `steerNow` |  | `TB`, `RESETSET`, `MOMSYNC` | 2 |
| `steerWait` |  | `TB`, `A.steer`, `RESETSET` | 4 |
| `suBack` |  | `SUGATE` | 1 |
| `suCode` |  | `SUGATE`, `A.suresend`, `A.sucheck`, `top-level L1187` | 2 |
| `suCycle` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `suErr` |  | `SUGATE`, `A.subk`, `A.suresend`, `A.sucheck` | 1 |
| `suFor` | `del` | `SUGATE` | 2 |
| `suNoMail` |  | `SUGATE`, `A.subk`, `A.sunomail`, `A.sucheck` | 2 |
| `sysBack` |  | `top-level L996`, `control:COND chip (toggle `S[k]=!S[k]`)` | 0 |
| `tHist` |  | `A.thist`, `A.thistoff`, `A.thistok`, `A.agego`, `top-level L1190` | 6 |
| `termsChg` |  | `A.termsok`, `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `termsNag` | `signup` | `A.emailgo`, `A.terms`, `A.google` | 1 |
| `tk` |  | `tick`, `A.next`, `A.prev`, `RESETSET`, `STARTSET`, `A.lastset` | 4 |
| `trail` |  | `PURGEHR`, `TB`, `A.steer`, `A.offerok`, `A.offerno`, `RESETSET` | 9 |
| `turned18` |  | `top-level L1191`, `control:COND chip (toggle `S[k]=!S[k]`)` | 1 |
| `tzAway` |  | `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `wasMinor` |  | `top-level L1190`, `top-level L1191` | 1 |
| `wdAt` |  | `A.wdnext` | 2 |
| `wdDone` |  | `A.wdnext`, `top-level L844`, `top-level L998`, `top-level L1225` | 4 |
| `wdHeld` |  | `A.wdheldgo`, `control:COND chip (toggle `S[k]=!S[k]`)` | 2 |
| `wdHold` |  | `A.wdnext`, `A.wdheldgo` | 1 |
| `wdKept` |  | `A.wdheldgo`, `A.wdkeep`, `top-level L1225` | 1 |
| `wdPend` |  | `A.wdnext`, `top-level L844` | 16 |
| `why` |  | `A.whyc`, `A.whyskip`, `A.fitedit`, `RESETSET` | 5 |
| `whyDone` |  | `A.whysave`, `A.whyskip`, `A.fitedit`, `RESETSET` | 2 |

## 4. Named groups the build must reproduce

### 4.1 Set plan: live choices versus the frozen snapshot

Live choices (edited in `music`, and in the `setplan` sheet "הסט הבא"; they apply from the **next** set, as the `music` screen says "ההגדרות האלה משנות את הסט הבא, לא את מה שמתנגן עכשיו"):

| Field | Meaning (from the code) | Written by |
|---|---|---|
| `dir` | direction of the set's energy line: `null`/`"auto"` (`DIRK()` returns `S.dir||"auto"`), `stay`, `down`, `up` (the keys of `DIRS`) | `A.dir` (L1305), `A.retune` (L814) |
| `setLen` | set length in minutes, default `40` (the code compares 20 and 60) | `A.setlen` (L802) |
| `gLike`, `gNo` | persistent genre preferences, at most 3 each, keys of `GENR` | `A.glike`, `A.gno` (L1298-1299) |
| `gSet` | **one-shot** genre override for the next set only; effective genres `GEFF()=S.gSet||S.gLike` | `A.gset`, `A.gsetclr`, `A.retune`; `A.gno` removes a blocked genre from it |
| `noLearn` | **one-shot** "do not learn from the next set" | `A.nolearn` (L1306) |

The snapshot `S.cur` (the frozen set plan):

1. When the user presses the CTA, the wrapper of `A.tune` (L1364) copies `{dir,setLen,gSet,noLearn}` into `S._pendPlan` (before `genesis`).
2. The `go()` wrapper (L1366): when leaving `genesis` for `playing` with `S.set` true it calls `STARTSET(S._pendPlan)`; leaving `genesis` any other way drops `_pendPlan` unless `S.genReady`.
3. `STARTSET(P)` (L1365) calls `RESETSET()`, sets `S.cur={dir,setLen,gSet,noLearn,fitAsk:!P.noLearn&&!S.fitSkip}`, copies it to `S._lastPlan`, then **clears the one-shots** (`S.gSet=null; S.noLearn=false`), `ti=pos=tk=0`, and sets `S._pendStart="dirUp"` when the direction is up, a heart-rate source is live and `bodyI===0`.
4. `A.lastset` (wrapper L1367) replays the previous plan: `S.cur=Object.assign({},S._lastPlan,{fitAsk:...})` after `RESETSET()`.
5. Everything that describes the set being played reads the snapshot through `CUR(k)` = `S.cur&&(k in S.cur)?S.cur[k]:S[k]` (so before any set, or without a snapshot key, it falls through to the live value). `DIRC()=CUR("dir")||"auto"`, `PLANN()` uses `CUR("setLen")`, the receipt text uses `DIRC()`.
6. `S.cur` is set to `null` only by the test hook `window.__go` (when its argument sets `dir`, `setLen`, `noLearn` or `gSet`). `A.fitask` (L1310) sets `S.cur.fitAsk=true` (or clears `fitSkip` when there is no snapshot). `MOMSYNC()` (L1378, run at the start of every render) creates a moment in `S.myMoms` when a set ends (`playState==="end"` on `playing`, online): it makes `S.cur={}` if missing and marks `S.cur._mom=<id>` so it happens once per set; the moment keeps a reference to the same `cur` object and, while that object is still `S.cur`, copies `fitAns`, `why`, `afterTaps` and the trail into the moment on every render.
7. `NEWSET()` (L1363) is an older twin of `STARTSET` that is defined but has no caller in the script (UNCLEAR: dead code; grep `NEWSET`).

```js
// L1362
const RESETSET=()=>{Object.assign(S,{bgStopped:false,fitVol:false,fitAnsVol:false,tk:0,_capNote:false,offerN:0,offerNo:[],shifts:[],fitAns:null,why:[],whyDone:false,afterDone:false,afterTaps:null,afterMode:false,_tb:null,trail:[],steerWait:false,steerIdx:null,steerNow:0,steerLast:null,offer:false,offerDir:null,_offerSeen:false,_pendStart:null,dirSoft:false,_el:0})}

// L1363
const NEWSET=()=>{RESETSET();S.cur={dir:S.dir,setLen:S.setLen,gSet:S.gSet,noLearn:!!S.noLearn};S.gSet=null;S.noLearn=false;S.ti=0;S.pos=0}

// L1365
const STARTSET=P=>{RESETSET();S.cur={dir:P.dir,setLen:P.setLen,gSet:P.gSet,noLearn:!!P.noLearn,fitAsk:!P.noLearn&&!S.fitSkip};S._lastPlan=Object.assign({},S.cur);S.gSet=null;S.noLearn=false;S.ti=0;S.pos=0;S.tk=0;if(DIRC()==='up'&&HRSRC()&&S.bodyI===0)S._pendStart='dirUp'}

// L1234
const CUR=k=>S.cur&&(k in S.cur)?S.cur[k]:S[k]

// L1234
const DIRK=()=>S.dir||'auto'

// L1234
const DIRC=()=>CUR('dir')||'auto'

// L1234
const PLANN=()=>{const L=(CUR('setLen')||40)*60;let n=0,s=0;for(;;){const d=TRACKS[n%5].d;if(n&&Math.abs(s+d-L)>=Math.abs(s-L))break;s+=d;n++}return n}
```

`RESETSET()` is the per-set reset: it zeroes `tk`, `offerN`, `offerNo`, `shifts`, `trail`, the steer fields and the fit/why fields listed above. It is called by `STARTSET`, `NEWSET` and `A.lastset`.

### 4.2 Offers counter and one-shot answers

| Field | Meaning (from the code) |
|---|---|
| `offer` | an offer from the heart rate is pending (set by `START_OFFER` and the test chips; cleared on answer, track change, set end) |
| `offerDir` | `"dirUp"` (at set start: "let the set rise more slowly than you chose"), `"down"` (softer from the next track) or `"up"` (livelier) |
| `offerN` | number of offers **shown** this set (counted when displayed, not when answered): `OFFCOUNT()` runs at the start of every `render()` through `window.__OC`, and does `S._offerSeen=true; S.offerN++` the first time `OFFVIS()` is true for a pending offer |
| `_offerSeen` | this pending offer has been counted |
| `offerNo` | directions the user declined or ignored this set; never offered again (`"dirUp"` also blocks `"down"`) |
| `_capNote` | the "that was the second offer" trail row was written |
| `shifts` | list of `{d:-1|1, t:<0..1 position>, src:"steer"|"offer"}` energy-line changes (the dashed line on the receipt) |
| `dirSoft` | the user accepted the gentler rise at the start (`"dirUp"` accepted) |
| `trail` | rows `[time, text]` shown in "מה השתנה בדרך"; `NOW()` fakes the time as `"14:"+(32+3*trail.length)`; `PURGEHR()` deletes the heart-rate-derived rows and `offer` shifts |
| `steerWait`, `steerLast`, `steerIdx`, `steerNow` | the user pressed "רך יותר"/"חי יותר" (`A.steer`, k=-1|1): it takes effect from the next track (`TB()` turns `steerWait` into `steerNow`); pressing the same direction again toasts "כבר ביקשת. זה ייכנס מהשיר הבא." |
| `_pendStart` | an at-start `"dirUp"` offer is waiting for 5 s on `playing` (`START_OFFER`) |

Rules in code: at most **2** offers per set (`START_OFFER` returns when `offerN>=2` or `offerNo` includes `"dirUp"`); an unanswered offer disappears at the next track change (`TB()`), is counted, and blocks the same direction (`offerNo`) with a trail row "הוצע כוונון לפי הדופק ולא נענה. הסט נשאר כמו שהוא."; `A.offerok`/`A.offerno` append their own trail rows and toasts; the wrappers at L1320 reset `_offerSeen` and add the cap note on the second offer. Offers are visible only when `OFFON(playState)` is true.

```js
// L1236
const OFFON=ps=>!!(S.offer&&HRSRC()&&SRCOK()&&S.set&&S.playing&&S.spotOk&&!['expired','nopremium'].includes(S.spotify)&&!S.srvDownMode&&!S.offline&&!S.bleWarm&&!S.steerWait&&['ok','buffer'].includes(ps))

// L1236
const NOFF=()=>!!(S.set&&FGNOW()&&!S.appLock&&OFFON(S.playState))

// L1236
const OFFVIS=()=>(S.scr==='playing'&&!S.sheet&&OFFON(S.playState))||(['shade','lock'].includes(S.scr)&&NOFF())

// L1236
const OFFCOUNT=()=>{if(S.offer&&!S._offerSeen&&OFFVIS()){S._offerSeen=true;S.offerN=(S.offerN||0)+1}}

// L1395
const START_OFFER=()=>{if(S.scr!=='playing'||!S._pendStart)return;S._pendStart=null;if((S.offerN||0)>=2||(S.offerNo||[]).includes('dirUp'))return;S.offer=true;S.offerDir='dirUp';S._offerSeen=false;render()}

// L1294
const TB=()=>{if(!S.set)return;S._pendStart=null;if(S.offer){const od=S.offerDir;S.offer=false;if(S._offerSeen){S.offerNo=(S.offerNo||[]).concat(od==='dirUp'?['dirUp','down']:[od]);S.trail=(S.trail||[]).concat([[NOW(),'הוצע כוונון לפי הדופק ולא נענה. הסט נשאר כמו שהוא.']]);if(S.offerN>=2&&!S._capNote){S._capNote=true;S.trail.push([NOW(),'זו הייתה ההצעה השנייה. בסט הזה אין עוד הצעות, ו\"רך יותר\" ו\"חי יותר\" זמינים תמיד.'])}}}S._offerSeen=false;if(S.offline)return;S.steerNow=S.steerWait?S.steerLast:0;S.steerWait=false;S.steerIdx=null}

// L1257
const NOW=()=>'14:'+(32+3*((S.trail||[]).length))

// L1257
const PURGEHR=()=>{S.offer=false;S._offerSeen=false;S._pendStart=null;S.dirSoft=false;S.shifts=(S.shifts||[]).filter(x=>x.src==='steer');S.trail=(S.trail||[]).filter(r=>!/לפי הדופק|ההצעה השנייה|הרצועה/.test(r[1]))}
```

### 4.3 Fit, learning, and "after the set"

- `fitAns` (`"yes"|"part"|"no"|null`, labels `FITN`), `why` (reasons from `WHY`), `whyDone`, `fitSkip`, `fitVol`, `fitAnsVol`: the "התאים לרגע?" answer flow (`A.fit`, `A.fitask`, `A.fitedit`, `A.whyc`, `A.whysave`, `A.whyskip`).
- `lrnGone` (learned rows the user forgot: `A.forget`), `mdForget`, `mdKeepOpen` (`A.mdforget`, `A.mdkeep`): "מה Kokonada למדה" and the moment-deletion details.
- `afterMode`, `_tb`, `afterTaps`, `afterDone`: re-marking the mood after the set ("אחרי"): `A.after` saves the current taps in `_tb` and goes to `session`; `A.aftersave` / `A.aftercancel` return to `playing`; `go()` restores `taps` from `_tb` when `afterMode` is left for another screen.

### 4.4 Heart-rate source and "live" gates

```js
// L380
const hcOn=()=>S.hc===false||S.hcGone||S.hcDenied?false:!!(S.hc||(S.health&&!['ok','waiting','expired'].includes(S.garmin)))

// L381
const bodyLive=()=>S.health&&(S.bleOn||hcOn())&&S.age!=='old'

// L1234
const HRSRC=()=>!!(S.health&&(S.bleOn||hcOn()))

// L1235
const SRCOK=()=>S.bleOn?!(S.bleLost||S.bleLostBg):!!(hcOn()&&!S.hcStale)

// L1015
const NP=()=>S.ntfDenied?'denied':(S.ntfPerm||'unasked')

// L1017
const FGON=()=>!!(S.health&&S.bgTune&&S.bleOn)

// L1235
const FGNOW=()=>!!(FGON()&&NP()!=='denied'&&!S.bgKilled&&!S.bgStopped)

// L376
const moodNow=function moodNow(){if(S.taps.length){const m=S.taps.reduce((s,p)=>[s[0]+p[0]/S.taps.length,s[1]+p[1]/S.taps.length],[0,0]);return[Math.max(-1,Math.min(1,m[0])),Math.max(-1,Math.min(1,m[1]))]}if(bodyLive())return BODYM[S.bodyI].m;return S.lastMood||[0,0]}
```

### 4.5 Banner and player predicates

```js
// L929
const BNR=()=>{if(S.scr==='playing'&&S.bgKilled)return'Android עצר את Kokonada ברקע לזמן מה, אז לא הגיעו הצעות כוונון. הסט המשיך לנגן כמו שנבנה.';if(S.scr==='session'&&S.diskFull)return'אין מקום בטלפון, הרגע לא נשמר.';if(S.scr==='session'&&S.musicOut)return'המוזיקה לא זמינה כרגע לכולם. רגעים נשמרים.';if(S.scr==='session'&&S.hcGone)return'Health Connect · אין גישה. שום דבר חדש לא נקרא.';if(S.scr==='playing'&&S.srvDownMode)return'השרת לא עונה. הסט ממשיך לנגן כמו שנבנה.';if(S.scr==='session'&&S.srvDownMode)return'השרת לא עונה. רגעים נשמרים בטלפון ויעלו כשהוא יחזור.';return''}

// L930
const BNRB=()=>S.scr==='playing'&&S.bgKilled?B('noop:battery','לסוללה','','style="font-weight:600;min-height:48px;min-width:48px;padding-inline:6px"'):S.scr==='session'&&S.hcGone&&!S.diskFull&&!S.musicOut?B('hcagain','לאשר שוב','','style="font-weight:600;min-height:48px;min-width:48px;padding-inline:6px"'):''

// L925
const STOP=()=>['device','spclosed','fail','end','acct','ext'].includes(S.playState)

// L927
const PLY=()=>S.playing&&!STOP()

// L928
const MST=()=>({device:'מנגנת במכשיר אחר · לנגן כאן',spclosed:'Spotify נסגרה · לפתוח שוב',fail:'הנגינה נעצרה',end:'הסט הסתיים',acct:'חשבון אחר ב־Spotify'})[S.playState]||tr().a

// L985
const BACK=function BACK(){if(S.sheet==='ntfask'||S.sheet==='ntfsys')return A.ntfno();if(S.sheet==='hcbg')return A.hcbgno();if(S.sheet==='bgintro')return A.bgno();if(S.sheet==='remotewd'||S.sheet==='termschg'){toast('האפליקציה עוברת לרקע.');return}if(S.sheet==='bio')S._bioFor='';const busy=S.submitting||S.delState==='busy'||S.expState==='busy'||S.eBusy||S.glBusy;
 if(S.sheet){if(busy){toast('עוד רגע, שומרים…');return}if(S.sheet==='withdraw'&&S.wdStep){S.wdStep=0;render();return}if(S.sheet==='agepk'&&S.agePk==='y'){S.agePk='m';render();return}S.sheet=null;render();return}
 if(busy){toast('עוד רגע, שומרים…');return}
 if(S.scr==='consent'){go(S.consentFrom||'connect');toast('ההסכמה לא נשמרה.');return}
 if(S.scr==='genesis'&&!S.genFail&&!S.genReady){clearTimers();S.gen=0;go('session');toast('הבנייה בוטלה. הנקודות שמורות.');return}
 if(S.scr==='onb'&&S.onb>0){S.onb--;render();return}
 if(S.afterMode&&S.scr==='session'){A.aftercancel();return}
 const bb=[...APP.querySelectorAll('button')].find(b=>b.innerHTML.includes('M9 6l6 6-6 6'));if(bb){bb.click();return}
 const M={playing:'session',body:'session',archive:'session',you:'session',genesis:'session'};if(M[S.scr]){go(M[S.scr]);return}
 toast(S.scr==='session'&&S.set?'האפליקציה עוברת לרקע, והמוזיקה ממשיכה.':'האפליקציה עוברת לרקע.')}
```

## 5. Side-panel controls (prototype tester only, not product UI)

The right-hand panel flips state directly; it is how a tester reaches every variant. A chip labelled in `COND` runs `S[k]=!S[k]` (and a few add special handling in later `$("cond")` handlers). Writers named `top-level L…` in the tables above are these handlers.

| Panel | Keys (state field: Hebrew label) |
|---|---|
| `JUMP` (jump to screen: `data-j`) | `splash`: פתיחה; `onb`: הדרכה; `age`: גיל; `blocked`: מתחת ל־16; `signin`: כניסה; `connect`: חיבורים; `consent`: הסכמה; `session`: סשן; `genesis`: ג׳נסיס; `playing`: מנגן; `receipt`: למה המוזיקה; `body`: גוף; `archive`: ארכיון; `you`: אישי; `music`: מוזיקה; `vault`: כספת; `about`: אודות; `lock`: מסך נעילה; `widget`: ווידג׳ט; `notif`: התראות; `shade`: לוח ההתראות; `applock`: נעילת האפליקציה |
| `COND` ("תנאים", toggles `S[k]`) | `light`: יום; `health`: שעון מחובר; `offline`: אופליין; `reduced`: תנועה מופחתת; `saver`: חיסכון בסוללה; `returning`: משתמש חוזר; `fieldFail`: רקע לא נתמך; `spDeny`: Spotify בלי אישור; `photoDeny`: Android 8–9: בלי הרשאת תמונות; `spSlow`: Spotify לא עונה; `srvFail`: השרת דוחה בקשה; `bgJob`: נשלח ברקע; `authExp`: כניסה פגה (רקע); `acctEmail`: חשבון מייל; `eWrong`: מייל: סיסמה שגויה; `eUnver`: מייל: לא אומת; `eLimit`: מייל: יותר מדי ניסיונות; `eExpired`: מייל: קוד פג; `eStale`: מייל: קוד בוטל (סיסמה אופסה); `pubBuild`: גרסה ציבורית בלי Garmin; `noBlur`: זכוכית בלי טשטוש; `gLink`: Garmin מחובר; `gDeny`: Garmin בלי אישור; `gCycle`: מצבי Garmin; `hcCycle`: מצבי Health Connect; `bleRef`: רצועה בלי הרשאה; `signCycle`: שגיאות כניסה; `polChg`: מדיניות השתנתה; `crash`: קריסה; `mustUpdate`: עדכון חובה; `srvDown`: השרת לא עונה; `hcEntry`: כניסה מ־Health Connect; `spNotListed`: Spotify: לא ברשימת הבודקים; `spRevoked`: Spotify: הגישה בוטלה; `spMarked`: Spotify: מחיקה לפני חיבור; `glCycle`: חיבור Google: שגיאות; `noLock`: טלפון בלי נעילת מסך; `playCycle`: תקלות בזמן ניגון; `diskFull`: אין מקום בטלפון; `loading`: טוען (שלד); `remote`: שינוי ממכשיר אחר; `genCycle`: בניית סט: איטי / נותק / עומס / נגמר הזמן / ברקע; `hcGone`: Health Connect: הגישה הוסרה; `hcImport`: Health Connect: ייבוא 90 יום; `baseForm`: עוד אין בסיס אישי; `bleRe`: רצועה: מתחברת שוב; `staleSet`: סט ישן בפתיחה; `musicOut`: מוזיקה לא זמינה לכולם; `termsChg`: תנאי שימוש עודכנו; `eRestore`: חזרה מאפליקציית המייל; `sr`: קורא מסך (TalkBack); `nav3`: ניווט בשלושה כפתורים; `kbd`: מקלדת פתוחה; `clk`: שעה ביום; `sysBack`: ← חזרה של Android; `ntfDenied`: התראות כבויות בטלפון; `bgKilled`: Android עצר את ההצעות ברקע; `bleLostBg`: רצועה התנתקה ברקע; `enLang`: English; `hcStale`: Health Connect: אין דופק חדש ברקע; `chanOff`: ערוץ התזכורת כבוי בטלפון; `lockGone`: נעילת המסך בטלפון הוסרה; `extPause`: מוזיקה הושהתה: שיחה / אוזניות / אפליקציה אחרת / מחוץ לאפליקציה / השהיה ארוכה; `netCycle`: בלי שרת: לא עונה / רשת בלי אינטרנט / שעון שגוי / תחזוקה; `momOld`: רגע בן יותר מ־30 יום; `tzAway`: בחו״ל (אזור זמן אחר); `oldAndroid`: Android 8–11 (רצועה דורשת מיקום); `noMail`: אין אפליקציית מייל; `restored`: Android סגר את האפליקציה באמצע; `newPhone`: טלפון חדש: 24 השעות הראשונות; `suCycle`: קוד במייל: שגוי / בוטל / פג / יותר מדי; `minor`: גיל 16–17; `turned18`: מלאו 18; `ilOnly`: השקה בישראל: בלי שורות אירופה; `wdHeld`: ביטול הסכמה מטלפון אחר: מחכה למחיקה; `offer`: הצעת כוונון לפי הגוף (מתחלף: פעיל/שקט); `fitSkip`: סוף סט בלי שאלת "התאים?"; `bleWarm`: הרצועה מתייצבת |
| `EDGE` ("מצבי קצה ושגיאות") | `failSign`: שגיאת כניסה; `failGen`: כשל ביצירת סט; `expired`: החשבון פג; `pfail`: ניגון נכשל; `pbuf`: טוען שיר; `hcPartial`: גישה חלקית ל־HC; `hcDenied`: HC לא אושר; `bleOn`: רצועה מחוברת; `pend`: סוף הסט; `hcMissing`: HC לא מותקן; `btOff`: Bluetooth כבוי; `firstRun`: פעם ראשונה; `consentV1`: הסכמה בנוסח ישן; `bleLost`: רצועה התנתקה |
| Spotify chips (`data-s`) | `ok` מחוברת; `none` לא מחוברת; `expired` פג תוקף; `missing` לא מותקנת; `nopremium` בלי Premium; `otherdevice` מכשיר אחר (sets `spotOk=k!=="none"`, `spotify=k`) |
| Archive chips (`data-r`) | `insights` השבוע; `few` שבוע ראשון; `list` רשימה; `loading` טעינה; `empty` ריק; `error` שגיאה (sets `archTab`, `archState`) |
| Data-age chips (`data-g`) | `live` חי; `min` לפני דקות; `hours` לפני שעות; `old` יותר מיממה (sets `S.age`, and `bleOn = age==="live"`) |
| Body chips (`data-b`) | `BODYM` index 0-4 = quiet, active, slowed, up, steady (word `BODYW`: שקט, פעיל, מואט, זריז, יציב); sets `bodyI`, `health=true`, clears taps |
| Mood swatches (`data-sw`) | the 16 mood colours from `MOODS`; sets one tap at that point |

`JUMP` handler: unless the target is an entry screen it sets `spotOk=true, spotify="ok"`, sets `health=true` once (`_j`); for `playing`/`receipt` without a set it sets `set=true` and default taps `[[0.5,-0.55],[0.35,-0.7]]`; `genesis` runs `A.tune()`; `onb` resets `onb=0`; then `go(k)`.

Test hooks exposed on `window` (L1394-1399): `__S()` (the state), `__go(k, o)` (assigns `o` into `S`, clears `S.cur` if the plan fields change, then `go(k)`), `__act(a,arg)`, `__toast(m)`, `__K()` (keys of `V` and `SH`), `__A()` (keys of `A`), `__tick`, `__settle`, `__click(sel)`, `__plate(x,y)`, `__tap(x,y)`, `__stop`, `__OC` (offer counter).
