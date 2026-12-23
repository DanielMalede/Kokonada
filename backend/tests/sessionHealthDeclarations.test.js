'use strict';

// BE-016 (DEC-111, DEC-118) — the store-facing declarations say what the session-health erasure does,
// word for word with the code (the regulatory brief's §12). Pure filesystem and source parsing:
//   • every field the erasure clears (sessionHealthPolicy.erasedFields) is named in the Retention
//     section on its model's row, and that row says withdrawal removes it;
//   • the exception text BE-016 replaces is gone, with its markers;
//   • the free text has its own row and is declared kept on withdrawal (C1);
//   • the tokens an operator checks are named, and the three timings are stated;
//   • P1's over-inclusion and DT-1b′'s chip rule are disclosed, with the chip words the code keeps;
//   • the user-scoped cache row names every registered namespace with the window the code sets;
//   • the learning rows and the Art. 9 section say what withdrawal removes and what it does not.

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.join(__dirname, '../..');
const PRIVACY_DOC = path.join(REPO_ROOT, 'docs/PRIVACY_DECLARATIONS.md');
const APP = path.join(__dirname, '../app');

const { erasedFields, CHIP_ONLY_ACTIVITIES } = require('../app/services/privacy/sessionHealthPolicy');
const { USER_KEY_NAMESPACES } = require('../app/utils/userRedisPurge');
const { GENERAL_SESSION_TITLE } = require('../app/services/sessionLabels');

const doc = () => fs.readFileSync(PRIVACY_DOC, 'utf8');
function section(markdown, title) {
  const start = markdown.indexOf(`## ${title}`);
  if (start === -1) return null;
  const rest = markdown.slice(start + 3);
  const next = rest.indexOf('\n## ');
  return next === -1 ? rest : rest.slice(0, next);
}
const retentionRows = () => section(doc(), 'Retention').split('\n').filter((l) => l.startsWith('|'));
const art9 = () => section(doc(), 'GDPR Art.9 consent');
const withdrawalBullet = () => art9().split('\n').find((l) => l.includes('`withdrawn` row'));

// An affirmative removal: "They stay … after health-data consent is withdrawn" must never read as one.
const WITHDRAWAL_REMOVES = /(?:removed|deleted|erased) when health-data consent is withdrawn|withdrawing health-data consent removes/i;
const namesField = (line, model, field) => line.includes(`\`${field}\``) || line.includes(`\`${model}.${field}\``);
const namesModel = (line, model) => line.includes(`\`${model}\``) || line.includes(`\`${model}.`);

describe('every field the erasure clears is declared on its model\'s row, as removed by withdrawal', () => {
  const fields = Object.entries(erasedFields()).flatMap(([model, list]) => list.map((field) => [model, field]));

  it('the policy lists fields for both models (the check is not vacuous)', () => {
    expect(fields.length).toBeGreaterThanOrEqual(10);
  });

  it.each(fields)('%s.%s', (model, field) => {
    const row = retentionRows().find((l) => namesModel(l, model) && namesField(l, model, field) && WITHDRAWAL_REMOVES.test(l));
    expect(row).toBeTruthy();
  });
});

describe('the exception BE-016 closes is gone, with its markers', () => {
  it('no BE-016 marker and no "does not clear" for the session fields remain', () => {
    expect(doc()).not.toContain('<!-- BE-016 -->');
    expect(doc()).not.toMatch(/does not (?:yet )?clear/i);
    expect(doc()).not.toMatch(/stay after[^|]*health-data consent is withdrawn/i);
  });
});

describe('the heart-rate snapshot and the free text are two rows (C1)', () => {
  it('no Retention row names both; the free text row says withdrawal does not remove it', () => {
    const rows = retentionRows();
    expect(rows.filter((l) => l.includes('biometricSnapshot.heartRate') && l.includes('contextPrompt'))).toEqual([]);
    const note = rows.find((l) => l.includes('`PlaylistSession.contextPrompt`'));
    expect(note).toMatch(/Withdrawing health-data consent does not remove it/);
    expect(note).toMatch(/before the session is 31 days old\*\* \(default; `SESSION_SENSITIVE_RETENTION_DAYS`\)/);
  });

  it('the heart-rate row states the three timings and its clock in the 31-day form', () => {
    const hr = retentionRows().find((l) => l.includes('`PlaylistSession.biometricSnapshot.heartRate`'));
    expect(hr).toMatch(/before the withdrawal answers/);
    expect(hr).toMatch(/once it lands/);
    expect(hr).toMatch(/daily `sessionTrim` job \(`healthErasures=`\)/);
    expect(hr).toMatch(/before the session is 31 days old\*\* \(default; `SESSION_SENSITIVE_RETENTION_DAYS`\)/);
    expect(hr).toMatch(/`trimmed=`/);
    expect(hr).toMatch(/`sessionHealth=`/);
  });
});

describe('the session row discloses how far the erasure reaches', () => {
  const sessionRow = () => retentionRows().find((l) => l.startsWith('| The session itself'));

  it('P1: the app does not record which sessions health data shaped, so every earlier session loses its targets', () => {
    expect(sessionRow()).toMatch(/does not record which sessions health data shaped/);
  });

  it('DT-1b′: the activities kept on a session past the trim are exactly the code\'s chip-only words', () => {
    const word = (key) => (key === 'winding down' ? 'Winding down' : key.charAt(0).toUpperCase() + key.slice(1));
    for (const key of CHIP_ONLY_ACTIVITIES) expect(sessionRow()).toContain(word(key));
    for (const shared of ['Running', 'Resting', 'Walking']) expect(sessionRow()).not.toContain(shared);
  });

  it('History lists an erased heart-rate session with the server\'s general title', () => {
    expect(sessionRow()).toContain(`"${GENERAL_SESSION_TITLE}" (Live)`);
  });
});

describe('the user-scoped cache row is the registry, with the windows the code sets', () => {
  const src = (rel) => fs.readFileSync(path.join(APP, rel), 'utf8');
  // A key window in the words the declaration uses: whole hours, else minutes (24 hours, never "1 day").
  const words = (seconds) => (seconds % 3600 === 0 ? `${seconds / 3600} hours` : `${seconds / 60} minutes`);
  const defaultOf = (rel, re) => {
    const m = src(rel).match(re);
    expect(m).toBeTruthy();
    return m[1];
  };
  // A default written as a product in the source (`12 * 3600`).
  const product = (expr) => expr.split('*').map((s) => Number(s.trim())).reduce((a, b) => a * b, 1);
  // The prefix a namespace's keys start with, as the declaration names it.
  const prefix = (ns) => ns.pattern('<user>').split('<user>')[0];
  const SET = require('../app/services/set/params');
  const WINDOWS = {
    'serve-ledger': () => `${Number(defaultOf('services/ledger/serveLedger.js', /LEDGER_HOT_DAYS \|\| '(\d+)'/))} days after its last write (default; \`LEDGER_HOT_DAYS\`)`,
    'candidate-pool': () => `${words(product(defaultOf('services/selection/candidatePool.js', /SELECTION_POOL_TTL_S \|\| String\(([\d *]+)\)/)))} (default; \`SELECTION_POOL_TTL_S\`)`,
    'live-buffer': () => `${words(Number(defaultOf('repositories/shadowBufferRepo.js', /SHADOW_BUFFER_TTL_S \|\| '(\d+)'/)))} (default; \`SHADOW_BUFFER_TTL_S\`)`,
    'bio-baseline': () => words(require('../app/services/biosonic/baselines').CACHE_TTL_S),
    'bio-affect': () => words(require('../app/services/biosonic/affectCache').AFFECT_TTL_S),
    'discovery-cache': () => words(require('../app/services/discovery/discoveryCache').DISCOVERY_CACHE_TTL_S),
    // Track 3 (D-07): the set's keys. Their windows are the set engine's own constants (services/set/params.js).
    'set-idem': () => words(SET.IDEM_TTL_S),
    'set-pending': () => words(SET.PENDING_SET_TTL_S),
    'set-live': () => `the set's length + ${words(SET.LIVE_SET_GRACE_S)}`,
    'set-index': () => words(SET[defaultOf('services/set/setEngine.js', /const CUR_TTL_S = P\.(\w+);/)]),
  };
  const cacheRow = () => retentionRows().find((l) => l.startsWith('| User-scoped cache (Redis)'));

  it('every registered namespace has a declared window (a new namespace forces a declaration)', () => {
    expect(USER_KEY_NAMESPACES.map((ns) => ns.name).sort()).toEqual(Object.keys(WINDOWS).sort());
  });

  it.each(USER_KEY_NAMESPACES.map((ns) => [ns.name, ns]))('%s: its prefix and its window, from the code', (name, ns) => {
    expect(cacheRow()).toContain(`\`${prefix(ns)}\` ${WINDOWS[name]()}`);
  });

  // RA-4 (#379): the erasing mark is deliberately outside the registry (no purge lifts it), so the registry test
  // above never asks for it; its window is read from the code here.
  it('the erasing mark: outside the registry, with its prefix and window from the code', () => {
    const erasing = src('services/set/erasing.js');
    const mark = erasing.match(/const keyOf = \(userId\) => `(erasing:)\$\{keyedPseudonym\(/);
    expect(mark).toBeTruthy();
    expect(USER_KEY_NAMESPACES.some((ns) => prefix(ns) === mark[1])).toBe(false);
    expect(cacheRow()).toContain(`\`${mark[1]}\` ${words(Number(defaultOf('services/set/erasing.js', /const ERASING_TTL_S = (\d+);/)))}`);
  });

  it('is erased on account deletion, Spotify disconnect and withdrawal, and names the in-flight window', () => {
    const row = cacheRow();
    expect(row).toMatch(/account deletion/);
    expect(row).toMatch(/\*\*Disconnect Spotify\*\*/);
    expect(row).toMatch(WITHDRAWAL_REMOVES);
    expect(row).toMatch(/`redisKeys=`/);
    // Round 2: no live lane writes `bio:affect:` at this head, so the old "a reading already being processed can write it
    // again" sentence is gone; the code fact the new sentence rests on is pinned in the DAN-015 D-1 test below.
    expect(row).not.toMatch(/heart-rate reading already being processed/);
    expect(row).toContain('No live heart-rate lane writes `bio:affect:` at this head');
  });

  it('never claims the whole of the user\'s Redis data: the job queue is outside the registry', () => {
    expect(cacheRow()).not.toMatch(/all (?:of the )?user-scoped Redis/i);
    expect(cacheRow()).toMatch(/job queue/);
  });

  it('stands after the ServeEvent row, so the TTL guard still reads that model\'s own row first', () => {
    const rows = retentionRows();
    expect(rows.indexOf(cacheRow())).toBeGreaterThan(rows.findIndex((l) => l.includes('`ServeEvent`')));
  });
});

// Round 1 (regulatory 1-4, compliance N1, N2 and N4, resilience B1 and N5): each statement says only
// what the code does.
describe('round 1: G3, the activity rule after B1, the in-flight pool and the job queue', () => {
  it('G3: every Retention row that states a removal on withdrawal names the user who had granted it', () => {
    const removalRows = retentionRows().filter((l) => WITHDRAWAL_REMOVES.test(l));
    expect(removalRows.length).toBeGreaterThanOrEqual(4); // serve events, the session, the heart rate, the cache
    for (const row of removalRows) expect(row).toMatch(/(?:for|by) a user who had granted it/);
    expect(withdrawalBullet()).toContain('for a user who granted health-data consent before the withdrawal');
  });

  it('B1: the session row removes the activity where the heart rate is still held, and past the trim only before the withdrawal', () => {
    const row = retentionRows().find((l) => l.startsWith('| The session itself'));
    expect(row).toContain('the activity of any session that still holds its heart rate');
    expect(row).toContain('the activity of a session made before the withdrawal whose heart rate and free text the daily job has already removed');
    expect(row).toContain('any activity on a session made after the withdrawal that holds no heart rate');
    expect(row).not.toContain('any session that carried a heart rate');
    expect(withdrawalBullet()).toContain('any activity on a session made after the withdrawal that holds no heart rate');
    expect(withdrawalBullet()).not.toContain('an activity chip chosen on a session that carried no heart rate;');
  });

  it('the in-flight candidate pool is named, with its window, in the cache row and the Art. 9 sentence', () => {
    const cache = retentionRows().find((l) => l.startsWith('| User-scoped cache (Redis)'));
    expect(cache).toMatch(/fails after the withdrawal can leave its candidate pool \(`pool:`\), which expires within 12 hours/);
    expect(cache).toMatch(/if that deletion did not finish, by the daily `sessionTrim` job \(`healthErasures=`\)/);
    expect(withdrawalBullet()).toMatch(/a candidate pool \(`pool:`\) left by a playlist generation already running that then fails \(it expires within 12 hours by default\)/);
  });

  it('account deletion erases the job queue\'s waiting learning jobs, and logs and backups keep their own retention', () => {
    expect(doc()).not.toContain('Deleting the account erases all of it');
    // Round 1 follow-up (regulatory, MUST NOT 3): naming the job queue as the only exception would imply
    // that deletion also reaches the values derived from health data in logs and backups.
    const healthLine = doc().split('\n').find((l) => l.includes('Deleting the account erases it'));
    expect(healthLine).toContain('application logs and any database backups follow their own retention');
    const deletionLine = doc().split('\n').find((l) => l.includes('Users can request data deletion'));
    expect(deletionLine).toContain('the account\'s learning jobs waiting in the job queue (`bull:reward-ingest:`)');
    expect(deletionLine).not.toMatch(/not yet deleted/);
  });
});

describe('the learning rows and the Art. 9 section', () => {
  it.each(['RewardEvent', 'PersonalWeights'])('the %s row says a withdrawal erases it when a grant was on file', (model) => {
    const row = retentionRows().find((l) => l.includes(`(\`${model}\`)`));
    expect(row).toMatch(/erased when a user who had granted health-data consent withdraws it/);
  });

  it('the Art. 9 withdrawal sentence lists what is erased, both later paths, and what withdrawal does not remove', () => {
    const bullet = withdrawalBullet();
    for (const phrase of [
      'Before it answers', 'when a grant was on file', 'heart-rate snapshot', 'serve event', 'user-scoped cache',
      'once it lands', 'daily `sessionTrim` job (`healthErasures=`)', 'History keeps each session (see **Retention** for what it keeps)',
      'free text', 'tracks', 'Live', '`bull:reward-ingest:`', '`bio:affect:`', 'logs', 'backups',
    ]) expect(bullet).toContain(phrase);
  });

  it('no erasure statement claims completeness', () => {
    const statements = [...retentionRows().filter((l) => /health-data consent/.test(l)), withdrawalBullet()];
    for (const line of statements) {
      expect(line).not.toMatch(/\b(?:erases?|removes?|deletes?|deleted|removed|erased)\s+(?:all|everything)\b|every trace|permanent(?:ly)?|nothing is kept|anonymi[sz]/i);
    }
  });
});

// J1 (BE-074, DEC-125): the learning jobs in the job queue. Each statement is what the code does: the
// removal options (queues/queue.js, workers/index.js, rewardDispatch.js), the purge on account deletion
// and on a withdrawal with a grant on file (queues/userJobPurge.js), and the token the withdrawal line prints.
describe('J1: the learning jobs in the job queue', () => {
  const jobsRow = () => retentionRows().find((l) => l.startsWith('| Learning jobs waiting to be written'));

  it('have their own Retention row: deleted once run, with the options and the token, health-derived, never a heart-rate value', () => {
    const row = jobsRow();
    expect(row).toBeDefined();
    for (const phrase of [
      '`bull:reward-ingest:`', '**Deleted as soon as the job has run**', '`removeOnComplete`', '`removeOnFail`',
      'never a heart-rate value', '**health-derived data**', 'names only the error\'s type', 'Deleted with the account',
      'when a user who had granted health-data consent withdraws it, deleted before the withdrawal answers', '`learningJobs=`',
    ]) expect(row).toContain(phrase);
  });

  // J1 round 1 (R3, R4): the whole payload and the whole step, including the shared count that names no user.
  it('names every field the job carries and what the step writes besides the learned preferences', () => {
    const row = jobsRow();
    expect(row).toContain('one job is queued for the step that writes `RewardEvent` and `PersonalWeights` and, for an open-catalogue recording, adds the play\'s outcome to a shared count for that recording that names no user.');
    expect(row).toContain('a change to the four ranking coefficients, whether a track picked as new to the listener paid off, and, for an open-catalogue (CC0) recording, its identifier and whether the play counted for or against it; never a heart-rate value.');
  });

  it('names what a deletion or a withdrawal does not reach: the running job, a play that ends meanwhile, an unreachable queue', () => {
    const row = jobsRow();
    expect(row).toContain('A job already running when the account is deleted or the consent is withdrawn, queued by a play that ends while either request is processed, or waiting while the job queue cannot be reached or does not answer in time, is deleted once it has run');
    expect(row).toContain('what it writes to the learned preferences is not removed by that request: after a withdrawal it follows the `RewardEvent` and `PersonalWeights` rows above, and for a deleted account it stays under the deleted account\'s ID until the daily sweep of deleted accounts\' data removes it, within a day (`BE-028`, `BE-094`).');
  });

  // J1 round 1 (R5): the health bullet points at Retention for every job deletion does not reach, not only a running one.
  it('the health-data bullet points at Retention for the jobs deletion does not reach and what they write', () => {
    const healthLine = doc().split('\n').find((l) => l.includes('Deleting the account erases it'));
    expect(healthLine).toContain('the learning jobs waiting in the job queue (`bull:reward-ingest:`; see **Retention** for the jobs it does not reach and what they write)');
  });

  it('stands right after the PersonalWeights row', () => {
    const rows = retentionRows();
    expect(rows.indexOf(jobsRow())).toBe(rows.findIndex((l) => l.includes('(`PersonalWeights`)')) + 1);
  });

  it('the token the row names is the one the withdrawal line prints', () => {
    const src = fs.readFileSync(path.join(APP, 'services/privacy/consent.js'), 'utf8');
    expect(src).toMatch(/learningJobs=\$\{learningJobs\}/);
  });

  it('the cache row points at the jobs\' own row', () => {
    const cache = retentionRows().find((l) => l.startsWith('| User-scoped cache (Redis)'));
    expect(cache).toContain('The job queue (`bull:`) is not part of this cache; its learning jobs have their own row above.');
  });

  it('the Play deletion answer says deletion erases the waiting jobs, and no longer that it does not', () => {
    const line = doc().split('\n').find((l) => l.includes('Users can request data deletion'));
    expect(line).toContain('user-scoped Redis state and the account\'s learning jobs waiting in the job queue (`bull:reward-ingest:`)');
    expect(line).toContain('Once a learning job has run, the job queue deletes it.');
    expect(line).toContain('but what it writes to the learned preferences is not deleted with the account: it stays under the deleted account\'s ID until the daily sweep of deleted accounts\' data removes it, within a day (see **Retention**; `BE-028`, `BE-094`).');
    expect(line).not.toContain('keeps no job'); // J1 round 1 (R6′): no completeness word
    expect(line).not.toMatch(/not yet deleted|J1\) lands/);
  });

  it('the Art. 9 bullet names the jobs among what withdrawal erases, and not among what it does not remove', () => {
    const bullet = withdrawalBullet();
    const keeps = bullet.indexOf('Withdrawal does not remove');
    expect(keeps).toBeGreaterThan(-1);
    expect(bullet.indexOf('`bull:reward-ingest:`')).toBeGreaterThan(-1);
    expect(bullet.indexOf('`bull:reward-ingest:`')).toBeLessThan(keeps);
    expect(bullet.slice(keeps)).not.toContain('`bull:reward-ingest:`');
    expect(bullet.slice(keeps)).toContain('a learning job already running when the withdrawal is made, queued by a play that ends while it is processed, or waiting while the job queue cannot be reached or does not answer in time, each deleted by the job queue once it has run, and what such a job writes to the learned preferences, which then follows their own retention (see **Retention**);');
  });

  it('no statement still says the jobs wait for J1', () => {
    expect(doc()).not.toMatch(/until BE-074 \(J1\) lands|not yet deleted with the account|completed learning jobs the job queue keeps/);
  });
});

// J2 (T14): the state recompute jobs, the daily trim of their event log and the sweep of deleted accounts'
// data. The texts are the set compliance and regulatory reconciled (j2-T14-declarations-final-draft.md),
// pinned verbatim; the numbers the row gives are read from the code here, so neither can drift alone.
describe('J2: the state recompute jobs and the sweep of deleted accounts\' data', () => {
  const stateRow = () => retentionRows().find((l) => l.startsWith('| State recompute jobs'));
  const jobsRow = () => retentionRows().find((l) => l.startsWith('| Learning jobs waiting to be written'));
  const playLine = () => doc().split('\n').find((l) => l.includes('Users can request data deletion'));
  const GATE = '<!-- NEEDS VERIFICATION: "within a day" holds only once DAN-050 records the sweep armed (the opsmarkers arming) and a sweep run: a [sessionTrim] line with orphanErasures= a number, not refused or disabled, orphanBacklog=0, stateEvents= a number, and failures=0; until then no store answer may rely on it. -->';

  it('has its own Retention row, right after the learning jobs row', () => {
    const rows = retentionRows();
    expect(stateRow()).toBeDefined();
    expect(rows.indexOf(stateRow())).toBe(rows.indexOf(jobsRow()) + 1);
  });

  it('R-a: the limits that rest on the daily job, and the line that is the check that it ran', () => {
    expect(stateRow()).toContain('The limits in this row that rest on the daily `sessionTrim` job hold only on a day it runs in full, with its sweep armed, neither refused nor disabled, and leaving no backlog. Each run logs one `[sessionTrim]` line, which is the check that it ran: `orphanErasures=` gives the deleted accounts erased, or reads `disabled` when the sweep is not armed and `refused` when it would not or could not run; `orphanBacklog=` gives the deleted accounts left, or `unknown` when they could not be counted; `stateEvents=` gives the event-log entries deleted, or `failed`; and `failures=0` shows that no step failed.');
  });

  it('the row\'s own NEEDS VERIFICATION comment gates it on DAN-050 and the arming', () => {
    expect(stateRow()).toContain('<!-- NEEDS VERIFICATION: not yet run. Change to "were removed by <date>, after a count taken on <date>" only when DAN-050 records the pre-merge count, the deploy, the 48-hour recount with the deployed commit, and the sweep armed (DAN-050 records the `opsmarkers` arming and a `[sessionTrim]` line whose `orphanErasures=` is a number, with `orphanBacklog=0` and `failures=0`); until then no store answer may rely on this row. -->');
  });

  it('the tokens the row names are the ones the code prints', () => {
    for (const token of ['`stateJobs=`', '`stateEvents=`', '`orphanErasures=`', '`orphanBacklog=`', '`failures=0`']) expect(stateRow()).toContain(token);
    expect(fs.readFileSync(path.join(APP, 'services/privacy/consent.js'), 'utf8')).toMatch(/stateJobs=\$\{stateJobs\}/);
    const trim = fs.readFileSync(path.join(APP, 'workers/sessionTrim.worker.js'), 'utf8');
    expect(trim).toContain("[['orphanErasures', 'orphanBacklog'],");
    expect(trim).toContain("['stateEvents', () => trimStateEvents()]");
  });

  it('the bounds the row states are the code\'s: the log size, its 24 hours, and the two delays', () => {
    const { QUEUE_EVENTS_MAX_LEN } = require('../app/queues/queue');
    const { STATE_EVENTS_MAX_AGE_MS } = require('../app/queues/stateVectorJob');
    const n = QUEUE_EVENTS_MAX_LEN['state-vector-recompute'];
    expect(stateRow()).toContain(`keeps only about its last ${n} to ${2 * n} entries`);
    expect(stateRow()).toContain(`deletes every entry more than ${STATE_EVENTS_MAX_AGE_MS / 3600000} hours old`);
    const delay = (file) => Number(fs.readFileSync(path.join(APP, file), 'utf8').match(/stateVectorJobOptions\(userId, ([\d_]+)\)/)[1].replace(/_/g, '')) / 1000;
    expect(stateRow()).toContain(`(the job runs ${delay('services/wearable/metricStore.js')} seconds later)`);
    expect(stateRow()).toContain(`(${delay('services/biosonic/baselines.js')} seconds later)`);
  });

  it('the gate comment stands twice: after the learning jobs row\'s deleted-account sentence and after the deletion line\'s sweep sentence', () => {
    expect(doc().split(GATE)).toHaveLength(3);
    expect(jobsRow()).toContain(`${'what it writes to the learned preferences is not removed by that request: after a withdrawal it follows the `RewardEvent` and `PersonalWeights` rows above, and for a deleted account it stays under the deleted account\'s ID until the daily sweep of deleted accounts\' data removes it, within a day (`BE-028`, `BE-094`).'} ${GATE}`);
    expect(playLine()).toContain(`${'Rows that a request already in progress writes for the account after the deletion, such as a health-data sync, are removed by the same daily sweep, within a day (`BE-028`, `BE-094`).'} ${GATE}`);
  });

  it('(d2): both deletion doors try the job purge, then the consent withdrawal, before anything else', () => {
    expect(playLine()).toContain('Account deletion, in the app and in the script, first tries to delete the account\'s waiting jobs and then, if the latest consent record is a grant, tries to record a withdrawal of the account\'s health-data consent before it deletes anything else, so that the steps that check consent stop processing the account\'s health data while it is deleted; if the deletion stops before it has erased the account\'s data, the account stays, with that consent withdrawn if the withdrawal was recorded.');
  });

  it('(g): the consent records row says what a deletion that stops part-way leaves', () => {
    const row = retentionRows().find((l) => l.startsWith('| Consent records'));
    expect(row).toContain('Account deletion first tries to add a withdrawal row when the latest row is a grant; if the deletion stops before it erases this history, a row it added stays and the account reads as withdrawn until the user grants consent again.');
  });
});

// DAN-015 (the regulatory brief at ae394f2): the declarations re-anchored on what the code does now.
// Each statement is pinned with the code fact it rests on, so neither can drift alone.
describe('DAN-015: the declarations re-anchored at ae394f2', () => {
  const src = (rel) => fs.readFileSync(path.join(APP, rel), 'utf8');
  const cacheRow = () => retentionRows().find((l) => l.startsWith('| User-scoped cache (Redis)'));

  it('D-1: the cache row says a playlist generation no longer writes `bio:affect:`; the state recompute job writes it, behind its start gate', () => {
    expect(cacheRow()).toContain('is imported by nothing in `backend/app`, so a reading already being processed when consent is withdrawn writes no estimate (TASKS `BE-562` guards that). A playlist generation no longer writes `bio:affect:`');
    // The true statement rests on this: nothing in backend/app imports liveStateAdapter (the one live-reading caller of resolveAffect).
    const importers = (function walkAll(dir) {
      return fs.readdirSync(path.join(APP, dir), { withFileTypes: true })
        .flatMap((e) => (e.isDirectory() ? walkAll(path.join(dir, e.name)) : [path.join(dir, e.name)]))
        .filter((f) => f.endsWith('.js'));
    }('.')).filter((f) => /require\([^)]*liveStateAdapter['"]\)/.test(src(f)));
    expect(importers).toEqual([]);
    expect(src('agents/runtime/physiology/liveStateAdapter.js')).toContain('const affect = await resolveAffect({');
    expect(cacheRow()).toContain('What writes the key is the state recompute job (`workers/stateVector.worker.js` `refresh`, through `services/biosonic/affectService.js` `resolveAffect`), which starts only for an account whose start gate admits it');
    expect(cacheRow()).toContain('Nothing is written while `WAVE4_AFFECT_DISABLED` is set (`affectService.js` `affectDisabled`) or while the cache cannot be reached.');
    // Round 3 (owner ruling 2026-12-22): NF-A is decided, the estimate is health data.
    expect(cacheRow()).toContain('NF-A, decided (owner ruling 2026-12-22): the state estimate (`bio:affect:`, kept 2 hours) is health data. It is written only by the consent-gated state recompute job, for an account with a current health-data grant, and the policy discloses it as health data.');
    expect(cacheRow()).not.toMatch(/owner decision pending|DAN015-Q3/);
    // R-04: nothing on the generation path or the socket layer reads or writes the estimate.
    const AFFECT_STORE = /resolveAffect\(|saveAffectState|peekAffectState|affectCache/;
    const walk = (dir) => fs.readdirSync(path.join(APP, dir), { withFileTypes: true })
      .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]))
      .filter((f) => f.endsWith('.js'));
    const scanned = [...walk('services/generation'), ...walk('sockets')];
    expect(scanned.length).toBeGreaterThanOrEqual(5); // the scan is not vacuous
    expect(scanned.filter((f) => AFFECT_STORE.test(src(f)))).toEqual([]);
    expect(src('services/generation/targetsBuilder.js')).toContain('async function buildTargets({ userId, live = {}, moodKey = null, taps = null, now = Date.now() } = {}) {');
    // The writer: the state recompute job, which runs `refresh` (the one resolveAffect call) only after its start gate admits the account.
    const worker = src('workers/stateVector.worker.js');
    expect(worker).toContain('const affect = await resolveAffect({');
    expect(worker).toContain("persist: 'await',");
    const run = worker.slice(worker.indexOf('async function process(job) {'));
    expect(run.indexOf('const start = await healthWriteFence(userId);')).toBeGreaterThan(-1);
    expect(run.indexOf('if (!start.admitted) {')).toBeGreaterThan(run.indexOf('const start = await healthWriteFence(userId);'));
    expect(run.indexOf('await refresh(userId, run);')).toBeGreaterThan(run.indexOf('if (!start.admitted) {'));
    expect(src('services/biosonic/affectService.js')).toContain('const affectDisabled = () => disabled(process.env.WAVE4_AFFECT_DISABLED);');
  });

  it('OPS-173: the MorningState row names the withdrawal and the HealthKit lane among what re-applies the profile rule', () => {
    const row = retentionRows().find((l) => l.includes('(`MorningState`)'));
    expect(row).toContain('erased with the account and (all-or-nothing, alongside `MedicalProfile`) by per-wearable disconnect, by a withdrawal of health-data consent, and when the HealthKit lane\'s refusal or repair pass re-applies that rule');
    // The withdrawal runs the per-wearable erasure for every provider (consent.js → wearableErasure.js).
    const consent = src('services/privacy/consent.js');
    expect(consent).toMatch(/for \(const provider of WEARABLE_PROVIDERS\) \{\s*try \{\s*await eraseWearableProvider\(user, provider\);/);
  });

  it('OPS-173 (update of 2026-10-18): the two HealthKit journal rows say what the repair pass clears and when it keeps the journal', () => {
    const batches = retentionRows().find((l) => l.includes('(`healthingestbatches`)'));
    expect(batches).toContain('terminal record: until the request or a five-minute repair pass removes it; a pass that cannot read the consent store, or whose re-application of the all-or-nothing profile rule fails, keeps it for the next pass');
    expect(batches).not.toContain('next five-minute repair pass removes it |');
    const cleanups = retentionRows().find((l) => l.includes('(`healthprojectioncleanups`)'));
    expect(cleanups).toContain('and clears the Apple-provenance values (resting heart rate and sleep) of a medical profile whose account no longer passes the consent and connection check, keeping the profile\'s fields that carry no Apple provenance.');
    expect(cleanups).not.toContain('clears stale Apple-owned medical-profile provenance without deleting unrelated legacy or manual fields');
    // A fence that cannot be read decides nothing; a failing rule propagates (the journal stays).
    expect(src('services/wearable/healthStoreV2.js')).toContain("if (fence.reason === 'consent_read_error') return false;");
    expect(src('services/wearable/healthSampleReconciliation.js')).toContain("if (fence.reason === 'consent_read_error' || fence.admitted) continue;");
  });

  it('the three sample rows name the withdrawal, which erases them whether or not a grant was on file', () => {
    const rows = retentionRows();
    const bio = rows.find((l) => l.includes('(`BiometricLog`)'));
    const health = rows.find((l) => l.includes('(`HealthSample`)'));
    const vital = rows.find((l) => l.includes('(`VitalSample`)'));
    expect(bio).toMatch(/ Deleted with the account, by per-wearable disconnect, and by a withdrawal of health-data consent\. \|$/);
    expect(health).toMatch(/ Deleted with the account, by the disconnect of the provider that sent it, and by a withdrawal of health-data consent\. \|$/);
    expect(vital).toContain('erased with the account, by per-wearable disconnect and by a withdrawal of health-data consent, and included in the subject\'s export');
    // G3: these rows are not "removed when withdrawn by a user who had granted it" — the wearable erasure
    // on a withdrawal runs for any account (consent.js: before, and outside, the hadGrantOnFile gate).
    for (const row of [bio, health, vital]) expect(row).not.toMatch(WITHDRAWAL_REMOVES);
    const consent = src('services/privacy/consent.js');
    expect(consent.indexOf('await eraseWearableProvider(user, provider);')).toBeGreaterThan(-1);
    expect(consent.indexOf('await eraseWearableProvider(user, provider);')).toBeLessThan(consent.indexOf('if (hadGrantOnFile) {'));
  });

  it('BE-122: the Art. 9 bullet says which failed steps the daily job completes and which are only reported', () => {
    const bullet = withdrawalBullet();
    expect(bullet).toContain('A failed step of the session, serve-event or user-scoped-cache erasure is recorded as owed (`User.healthErasurePendingAt`) and completed by the daily `sessionTrim` job (`healthErasures=`).');
    expect(bullet).toContain('is reported in the `[consent-withdrawal]` line (`providerErasureFailures=`, `learning=failed`, `learningJobs=failed`, `stateJobs=failed`) and is not retried automatically');
    expect(bullet).toContain('The withdrawal still answers success, and the user has no retry path in the app.');
    expect(bullet).not.toContain('and a step that did not finish is completed by the daily');
    const consent = src('services/privacy/consent.js');
    for (const token of ['providerErasureFailures=${providerErasureFailures}', 'learning=${learning}', 'learningJobs=${learningJobs}', 'stateJobs=${stateJobs}']) {
      expect(consent).toContain(token);
    }
    // The daily sweep finishes only the session-health erasure; it never retries the other steps.
    expect(src('services/privacy/sessionHealthSweep.js')).not.toMatch(/eraseWearableProvider|purgeLearnedPersonalization|purgeUserJobs/);
    // The withdrawal answers with the consent status, whatever the erasure reported.
    // RA-4: the call is a bare statement (its result is not read), and the handler's next answer is the
    // consent status, with no error status in between.
    const ctrl = src('controllers/consentController.js');
    const call = ctrl.match(/^\s+await withdrawConsent\(req\.user\._id, purpose\);$/m);
    expect(call).toBeTruthy();
    const rest = ctrl.slice(call.index + call[0].length, ctrl.indexOf('\n};', call.index));
    const answer = rest.indexOf('res.json(await getConsentStatus(');
    expect(answer).toBeGreaterThan(-1);
    expect(rest.slice(0, answer)).not.toContain('res.status(');
    // The app offers the withdrawal only while a grant is on file, so a second withdrawal is not offered.
    const vault = fs.readFileSync(path.join(REPO_ROOT, 'mobile/KokonadaHealth/src/experience/profile/VaultConsentPanel.tsx'), 'utf8');
    const button = vault.indexOf('accessibilityLabel="withdraw-consent"');
    const section = vault.lastIndexOf('{/* Withdrawal', button);
    const gate = vault.indexOf('{consentGranted ? (', section);
    expect(section).toBeGreaterThan(-1);
    expect(gate).toBeGreaterThan(section);
    expect(gate).toBeLessThan(button);
  });

  it('OPS-172 (round 3): the Health and fitness answer, here and in the Play declaration, is the NF-A ruling of 2026-12-22', () => {
    // Owner ruling 2026-12-22 (items 4 and 8): heart rate and resting heart rate under both Health info and Fitness
    // info; "Optional: Yes" only for the mood-only path; the 2-hour state estimate is health data; the consent gate stays.
    const HF = "  - **Health and fitness** → **Health info** (heart rate, resting heart rate) and **Fitness info** (heart rate, resting heart rate): the two values are declared under both categories (owner ruling 2026-12-22). Purposes: App functionality and Personalization (owner ruling 2026-12-22: the learning reward is derived from the heart-rate slope, `backend/app/services/learning/rewardDispatch.js:30-31`). **PENDING COPY FIX MB-467: the consent screen and the in-app rationale will name personalization among the purposes; true only once MB-467 lands.** Personalization is declared ahead of the code: `dispatchReward` has no caller at this head (**PENDING CODE FIX BE-651**). Linked to user. **Optional: Yes** (in the Console, select \"Optional\" for both types), for the mood-only path only: the app works without a wearable on the \"Try with mood only\" path, and nothing from a health source is collected on it. Where the user turns health data on, the collection stands behind the consent gate (`requireConsent`), and the 2-hour state estimate (`bio:affect:`) is health data too (NF-A decided, owner ruling 2026-12-22). SpO₂/respiratory rate are **not** collected, and since DEC-212 the Android app reads and sends no HRV and no sleep (`mobile/KokonadaHealth/src/health/mapToBackend.ts:3-5`). **PENDING CODE FIX BE-566:** the consent screen still lists `hrv`, `sleep` and `historical_access_182d` (`mobile/KokonadaHealth/src/health/consentApi.ts:25-31`).";
    expect(doc().split('\n')).toContain(HF);
    const store = fs.readFileSync(path.join(REPO_ROOT, 'docs/store/play-health-connect-declaration.md'), 'utf8');
    const row = store.split('\n').find((l) => l.startsWith('| Is data collection optional?'));
    expect(row).toBe("| Is data collection optional? | **Yes** (select \"Optional\" in the Console for Health info and Fitness info), for the mood-only path only: the app has a \"mood only\" path that works without any wearable and collects nothing from a health source. Where the user turns health data on, the consent gate stays, and the 2-hour state estimate (`bio:affect:`) is health data (NF-A decided, owner ruling 2026-12-22). |");
    expect(store.split('\n').find((l) => l.startsWith('| Data type (health) |'))).toContain("**Health and fitness → Health info** (heart rate, resting heart rate) and **Fitness info** (heart rate, resting heart rate): both values under both categories (owner ruling 2026-12-22), with the purposes **App functionality** and **Personalization**");
    // Nothing in either file still says the decision is pending.
    for (const text of [doc(), store]) expect(text).not.toMatch(/owner decision pending|DAN015-Q3|File no Health and fitness answer/);
    // The code fact the "mood only" claim rests on: every special-category ingestion route is behind the consent gate (H-9).
    expect(src('routes/integrations.js')).toContain('requireConsent(HEALTH_CONSENT), healthBatchIngest');
  });

  it('BE-097: the Play Personal info answer declares the User IDs the account is keyed by, as required', () => {
    const line = doc().split('\n').find((l) => l.includes('Personal info →'));
    expect(line).toBe('  - Personal info → **Email address**, **Name** (optional), **User IDs** (the account ID, the sign-in provider\'s subject or, for a password account, the normalized email, and the Garmin user ID when Garmin is connected). Purpose: Account management. Linked to user. Optional/required: required (email, User IDs).');
    const user = fs.readFileSync(path.join(APP, 'models/User.js'), 'utf8');
    expect(user).toContain('ssoId:       { type: String, required: true },');
    expect(user).toContain('garminUserId:      encryptedString({ default: null }),');
    // R287-4, C287-5: a password account's ssoId is its normalized email; the export names the account ID and the Garmin ID.
    const signup = src('services/auth/passwordAuth.js');
    expect(signup).toContain('const email = normalizeEmail(rawEmail);');
    expect(signup).toContain("const user = await User.create({ ssoProvider: 'password', ssoId: email, email });");
    const exporter = src('services/privacy/userDataExport.js');
    expect(exporter).toContain('subjectId:  String(userId),');
    expect(exporter).toContain('garminUserId:     u.garminUserId,');
    expect(src('controllers/integrationsController.js')).toContain('user.garminUserId = garminUserId;');
    // C287-2, R287-2, round 2 (compliance P3): the Play declaration's Data safety row declares the same User IDs, the Garmin ID included.
    const store = fs.readFileSync(path.join(REPO_ROOT, 'docs/store/play-health-connect-declaration.md'), 'utf8');
    expect(store.split('\n').find((l) => l.startsWith('| Other data types collected |'))).toBe("| Other data types collected | Personal info → Email (required), Name (optional), User IDs (required: the account ID and the sign-in identifier, and the Garmin user ID when Garmin is connected); App activity → user-generated music/taste content + in-app actions; Device or other IDs → the installation ID, the installation's public key and the phone's model name (`backend/app/models/Device.js`; purpose App functionality and account security; linked to the user). A push token adds no item and no answer (prose only: its Console home is Device or other IDs, already declared for the installation ID, and the ephemeral setting does not apply; the server accepts a device token in the sign-in body and stores none since R-31, `backend/tests/auth.noPushTokens.test.js`; the shipped app sends none). |");
    // The push-token statement in the Data safety list of the privacy declarations says the same.
    expect(doc().split('\n').find((l) => l.startsWith('  - Device or other IDs →'))).toContain("A push token is prose only and adds no Console item (its Console home is Device or other IDs, already declared above for the installation ID; the ephemeral setting does not apply): the server accepts a device token in the sign-in body and stores none since R-31 (`backend/app/controllers/authController.js:103`, `backend/tests/auth.noPushTokens.test.js`), and the shipped app sends none (no push library and no `deviceToken` field in `mobile/KokonadaHealth/src`).");
    expect(fs.existsSync(path.join(__dirname, 'auth.noPushTokens.test.js'))).toBe(true);
  });

  it('C287-1: the holds on the store answers are visible, not only in comments', () => {
    const store = fs.readFileSync(path.join(REPO_ROOT, 'docs/store/play-health-connect-declaration.md'), 'utf8');
    const start = store.indexOf('> **Do not submit until:**');
    expect(start).toBeGreaterThan(-1);
    const hold = store.slice(start, store.indexOf('\n\n', start)).replace(/\n> /g, ' ');
    expect(hold).toContain("every `PENDING CODE FIX` and `PENDING COPY FIX` marker closed and the rows of section 6 closed at the filing SHA (NF-A is decided, owner ruling 2026-12-22, and every Health and fitness answer re-checked against it); `DAN-050`'s sweep record (the 'within a day' answers and the `MedicalProfile` E-3 count); the sub-processor list complete (Sentry, `DAN-018`; the Atlas region).");
    const gate = section(store, '6. Pre-submission gate').split('\n');
    expect(gate).toContain('- [ ] Every Health and fitness answer re-checked against the NF-A ruling (owner ruling 2026-12-22: the 2-hour state estimate is health data; "Optional: Yes" for the mood-only path only).');
    expect(gate).toContain("- [ ] No marker stands: `grep -nE \"PENDING (CODE|COPY) FIX (B[E]|M[B])-\" docs/PRIVACY_DECLARATIONS.md docs/store/play-health-connect-declaration.md` prints nothing.");
    expect(gate).toContain("- [ ] These rows are closed at the filing SHA, each by its own test: `BE-560` (track 3's row; `BE-516` is the same defect's earlier row), `BE-566`, `BE-567`, `BE-568`, `BE-571`, `BE-572`, `BE-573`, `BE-650`, `BE-651`, `BE-652`, `BE-653`, `BE-654`, `MB-415`, `MB-467`, `MB-488`, `MB-519`, `MB-520`, `MB-521`, `MB-522`, `MB-523`, and `BE-027` with `BE-029` (the nightly analysis processes a stored profile with no consent check).");
    expect(gate).toContain("- [ ] Release gate G-1: track 3 (`feat/bp-t3-set-learning`) never reaches production or a store listing without `BE-560` and `BE-571` in the same release; `backend/tests/moment.spotifyErasure.integration.test.js` is green on the release SHA.");
    expect(gate).toContain('- [ ] `DAN-050`\'s sweep record on file (the \'within a day\' answers and the `MedicalProfile` E-3 count).');
    expect(gate).toContain('- [ ] The sub-processor list complete (Sentry, `DAN-018`; the Atlas region).');
    const checklist = section(doc(), 'Cross-store consistency checklist').split('\n');
    expect(checklist).toContain('- [ ] Sub-processor list complete (Sentry/DAN-018, Atlas region/DAN-018). The Health and fitness Data safety answers are the ones under **Google Play — Data Safety Form** above (NF-A decided, owner ruling 2026-12-22).');
    expect(checklist).toContain("- [ ] No marker stands: `grep -nE \"PENDING (CODE|COPY) FIX (B[E]|M[B])-\" docs/PRIVACY_DECLARATIONS.md docs/store/play-health-connect-declaration.md` prints nothing.");
    expect(checklist).toContain("- [ ] These rows are closed at the filing SHA, each by its own test and not by this document: `BE-560` (track 3's row, with `backend/tests/moment.spotifyErasure.integration.test.js` green on the release SHA; `BE-516` is the same defect's earlier row), `BE-566`, `BE-567`, `BE-568`, `BE-571`, `BE-572`, `BE-573`, `BE-650`, `BE-651`, `BE-652`, `BE-653`, `BE-654`, `MB-415`, `MB-467`, `MB-488`, `MB-519`, `MB-520`, `MB-521`, `MB-522`, `MB-523`, and `BE-027` with `BE-029` (the nightly analysis processes a stored profile with no consent check).");
    expect(checklist).toContain("- [ ] Release gate G-1: track 3 (`feat/bp-t3-set-learning`) never reaches production or a store listing without `BE-560` and `BE-571` in the same release.");
    expect(checklist).toContain('- [ ] The Apple label is a DRAFT and stays unfiled while iOS is frozen.');
    expect(checklist).toContain('- [ ] A retention limit for moments is decided (TASKS `DAN-166`) before any EU/UK launch.');
  });

  it('C287-8: the Sub-processors lead sentence excepts the hosting and database providers, which hold the raw values', () => {
    const lead = section(doc(), 'Sub-processors (who touches the data, and what they receive)').split('\n').find((l) => l.startsWith('Kokonada uses the following processors.'));
    expect(lead).toBe('Kokonada uses the following processors. None is an advertiser. Apart from the hosting and database providers, which run and store the service on Kokonada\'s behalf, none receives raw biometric values or free text. All processing is on Kokonada\'s behalf to deliver the feature the user requested.');
  });

  it('hosting: Railway names its region and the cache it keeps on disk; Vercel, torn down, is no longer a row', () => {
    const lines = doc().split('\n');
    expect(lines.find((l) => l.startsWith('| **Railway**'))).toBe('| **Railway** | Application/API hosting, and the cache and job queue (Redis, kept on a disk volume as a snapshot written every 60 seconds when a key changed), in Railway\'s US West region (California, United States) | All application traffic (encrypted in transit), and what the cache and job-queue rows of **Retention** list | — <!-- verified: Railway service config read by the coordinator on 2026-11-17 (region `sfo` in the service config, Railway\'s US West (California) region; Redis 8.2.9, persistent volume, --save 60 1); not code, re-read before each store submission. Whether Railway backs up that volume, and for how long, is unrecorded. --> |');
    expect(lines.filter((l) => l.startsWith('| **Vercel**'))).toEqual([]);
    const atlas = lines.findIndex((l) => l.startsWith('| **MongoDB Atlas**'));
    expect(lines[atlas + 1]).toBe('<!-- NEEDS VERIFICATION: the MongoDB Atlas region is unrecorded (DAN-018); Railway per the coordinator\'s read of 2026-11-17; Vercel was torn down on 2026-09-23 (DAN-002) and its row removed. Sentry: `SENTRY_DSN` is defined on production (`BE-020`, `DAN-018`); until its value is read and Sentry is listed here with its region and what it receives, or the variable is removed (owner (b)), this list is incomplete and no store answer or policy recipient list may be filed from it. -->'); // C287-3
    expect(lines).toContain('- [ ] Re-verify inventory after Web Sunset removes web-only surfaces (drops the Vercel sub-processor). (Vercel torn down 2026-09-23, `DAN-002`)');
  });

  it('W: the website and the privacy mailbox have their own section, between the Sub-processors and Retention', () => {
    const TITLE = 'Website and privacy mailbox (outside the app)';
    const d = doc();
    const w = section(d, TITLE);
    expect(w).toBeTruthy();
    expect(d.indexOf(`## ${TITLE}`)).toBeGreaterThan(d.indexOf('> ZDR is not documented to disable prompt caching; no copy may say Groq retains nothing.'));
    expect(d.indexOf(`## ${TITLE}`)).toBeLessThan(d.indexOf('\n## Retention'));
    // R287-1 (b): the section's placement is the brief's recommendation, not yet the owner's ruling.
    const MARKER = '<!-- OWNER DECISION (DAN-015, decision 1): these recipients sit in their own section, outside Sub-processors, so the Data safety answers stay about the app only. This is the brief\'s recommendation, not yet a ruling. If they move into Sub-processors, its lead sentence that no processor receives raw biometric values or free text no longer holds, because Cloudflare receives the whole message. -->';
    expect(d).toContain(`## ${TITLE}\n${MARKER}\n`);
    for (const phrase of [
      '`privacy@kokonada.com`',
      'DNS only, not proxied',
      'GitHub\'s words: "When a GitHub Pages site is visited, the visitor\'s IP address is logged and stored for security purposes, regardless of whether the visitor has signed into GitHub or not."',
      '<!-- NEEDS VERIFICATION: true once the Pages custom domain is set and the pages are published (DAN-104); until then nothing is served at the domain. GitHub\'s text: docs.github.com "About GitHub Pages", Data collection, fetched 2026-11-17. -->',
      'The recipients below see the site\'s visitors and the mail, not the app\'s data.',
      '| ⟨OWNER FACT: the personal mailbox\'s provider⟩ |',
      '⟨OWNER DECISION: period⟩',
      '⟨OWNER DECISION: and to keep a record of a privacy request⟩',
    ]) expect(w).toContain(phrase);
    // R287-3, C287-7: Cloudflare's own words, and the routing record it keeps, with its query window.
    const routing = w.split('\n').find((l) => l.startsWith('| **Cloudflare** (Email Routing for `privacy@kokonada.com`)'));
    expect(routing).toContain('health information included; Cloudflare states that it "will not store or access the emails", and keeps a record of each routed message (sender, recipient, subject, message ID and what it did with the message), which can be queried for 31 days <!-- NEEDS VERIFICATION: sources fetched 2026-11-17. The quote "will not store or access the emails" rests on developers.cloudflare.com/email-routing/llms-full.txt, not confirmed on a live page. The field list and "Metrics can be queried (and are retained) for the past 31 days." are at developers.cloudflare.com/email-service/observability/metrics-analytics/; the dashboard activity log filters 30 days (developers.cloudflare.com/email-service/observability/logs/). Whether anything is kept beyond 31 days (backups, the Cloudflare DPA): UNRETRIEVED. --> | Forwarded to the owner\'s personal mailbox |');
    // Round 2 (regulatory new finding 2): the comment cites both Cloudflare sources; the one-page citation is gone.
    expect(routing).not.toContain('Email Routing analytics, fetched 2026-11-17');
    expect(w).not.toContain('Cloudflare keeps a record of the routing activity');
    // C287-7, round 2 (regulatory new finding 1): the app opens the policy in two places, the browser
    // and the Health Connect screen's WebView, at the address legalLinks.ts holds until MB-142.
    expect(w).toContain('The app opens the policy in two places: its privacy link opens it in the device\'s browser (`PrivacyPolicyLink.tsx`), and the Health Connect privacy-policy screen loads it inside the app (`PermissionsRationaleActivity.kt`, a WebView with JavaScript off). Both request the address in `legalLinks.ts` `PRIVACY_POLICY_URL`, which is `https://kokonada.github.io/privacy/` until `MB-142` moves it here (DEC-186). The request carries what a browser sends, such as the IP address and a user agent. <!-- NEEDS VERIFICATION: whether the Android WebView also sends the app\'s package name (X-Requested-With) is unverified; check on a device before any sentence says the site cannot tell the request came from the app. -->');
    expect(w).not.toContain('the app itself sends the site nothing');
    expect(w).not.toContain('The app sends them nothing.');
    const link = fs.readFileSync(path.join(REPO_ROOT, 'mobile/KokonadaHealth/src/legal/PrivacyPolicyLink.tsx'), 'utf8');
    expect(link).toContain('.then(() => Linking.openURL(PRIVACY_POLICY_URL))');
    expect(link).not.toMatch(/\bfetch\(|WebView/);
    const links = fs.readFileSync(path.join(REPO_ROOT, 'mobile/KokonadaHealth/src/legal/legalLinks.ts'), 'utf8');
    expect(links).toContain("export const PRIVACY_POLICY_URL = 'https://kokonada.github.io/privacy/';");
    const strings = fs.readFileSync(path.join(REPO_ROOT, 'mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml'), 'utf8');
    expect(strings).toContain('<string name="privacy_policy_url" translatable="false">https://kokonada.github.io/privacy/</string>');
    const rationale = fs.readFileSync(path.join(REPO_ROOT, 'mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/PermissionsRationaleActivity.kt'), 'utf8');
    expect(rationale).toContain('val uri = Uri.parse(getString(R.string.privacy_policy_url))');
    expect(rationale).toContain('web.settings.javaScriptEnabled = false');
    expect(rationale).toContain('web.loadUrl(policy.toString())');
    // The app's sub-processors stay app-only: none of the site's recipients is listed there.
    expect(section(d, 'Sub-processors (who touches the data, and what they receive)')).not.toMatch(/kokonada\.com|Cloudflare|GitHub Pages/);
  });

  it('H-9: the Art. 9 section names the Suunto webhook as the fourth consent-gated ingestion route', () => {
    const bullet = art9().split('\n').find((l) => l.startsWith('- **H-9 is now fully closed'));
    expect(bullet).toContain('All four special-category ingestion routes are consent-gated: `/apple/push` and `/health/batch` via the session-authed `requireConsent` middleware; `POST /integrations/suunto/webhook` (session-authed) via the same check made inline in its handler, before the signature is verified or the payload handled;');
    // R287-5: the watch lane's clause, and the live socket event under the same check.
    expect(bullet).toContain('`POST /integrations/watch/hr` (the device-token-authed live BLE heart-rate lane, which has no session req.user) via an inline check');
    expect(bullet).toContain('running BEFORE any body validation or socket delivery. The live socket event biometric_push applies the same current-grant check and drops a reading without one. <!-- verified:');
    expect(bullet).not.toContain('before any parsing or write;');
    expect(bullet).not.toContain('previously the one gap');
    const bh = src('sockets/biometricHandler.js');
    // S-14 (DEC-207, DEC-208): behind that check a strap or Health Connect sample goes to the set bus, any other reading
    // to handleBiometricReading; the current-grant check comes first and returns, before either.
    const pushAt = bh.indexOf("socket.on('biometric_push', async (payload) => {");
    expect(pushAt).toBeGreaterThan(-1);
    const push = bh.slice(pushAt, bh.indexOf("socket.on('live_mode'", pushAt));
    expect(push).toMatch(/if \(!\(await admitHealthProcessing\(uid\)\)\) \{[\s\S]*?return;\s*\}[\s\S]*?setBus\.emit\(setBus\.EVENTS\.HR_SAMPLE[\s\S]*?handleBiometricReading\(socket, source, raw\);/);
    expect(bullet).toContain('backend/app/controllers/integrationsController.js suuntoWebhook');
    expect(bullet).toContain('backend/tests/suuntoConsentGate.test.js');
    expect(bullet).not.toContain('All three special-category ingestion routes');
    // The route is session-authed (below router.use(auth)), and its handler reads consent before the write.
    const routes = src('routes/integrations.js');
    expect(routes.indexOf("router.post('/suunto/webhook',       suuntoWebhook);")).toBeGreaterThan(routes.indexOf('router.use(auth);'));
    const ctrl = src('controllers/integrationsController.js');
    const handler = ctrl.slice(ctrl.indexOf('exports.suuntoWebhook = async'), ctrl.indexOf('exports.wearableStatus'));
    expect(handler).toContain('const reason = denialReason(await getConsentStatus(req.user._id, HEALTH_CONSENT_PURPOSE));');
    expect(handler.indexOf('getConsentStatus')).toBeLessThan(handler.indexOf('suunto.handleWebhook('));
  });

  // A line citation is evidence only while the cited lines still hold what it names.
  it('the line citations re-anchored at ae394f2 point at the code they name', () => {
    const lines = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8').split('\n');
    const span = (rel, from, to = from) => lines(rel).slice(from - 1, to).join('\n');
    const EXPORT = 'backend/app/services/privacy/userDataExport.js';
    const ERASURE = 'backend/app/services/privacy/erasure.js';
    const ROUTES = 'backend/app/routes/integrations.js';
    const d = doc();
    const cites = [
      [`${EXPORT}:54 `, () => expect(span(EXPORT, 54)).toContain("redact: ['passwordHash']")],
      [`${EXPORT}:70-72;`, () => expect(span(EXPORT, 70, 72)).toContain('Deliberately excludes OAuth token blobs\n// (spotifyToken/youtubeMusicToken/wearableToken)')],
      [`exported ${EXPORT}:25,57 `, () => { expect(span(EXPORT, 25)).toContain("require('../../models/ConsentRecord')"); expect(span(EXPORT, 57)).toContain('{ model: ConsentRecord },'); }],
      [`erased ${ERASURE}:22,157;`, () => { expect(span(ERASURE, 22)).toContain("require('../../models/ConsentRecord')"); expect(span(ERASURE, 157)).toContain('await ConsentRecord.deleteMany({ userId });'); }],
      [`${EXPORT}:42-68,87-113`, () => { expect(span(EXPORT, 42, 68)).toMatch(/^const COLLECTIONS = \[[\s\S]*\{ model: ConsentRecord \}[\s\S]*\];$/); expect(span(EXPORT, 87, 113)).toMatch(/^async function exportUserData\(userId\) \{/); }],
      [`${ROUTES}:84,88 (requireConsent`, () => { expect(span(ROUTES, 84)).toContain('requireConsent(HEALTH_CONSENT), appleHealthPush'); expect(span(ROUTES, 88)).toContain('requireConsent(HEALTH_CONSENT), healthBatchIngest'); }],
      [`${ROUTES}:22,84,88;`, () => expect(span(ROUTES, 22)).toContain("const requireConsent = require('../middleware/requireConsent');")],
    ];
    for (const [cite, holds] of cites) {
      expect(d).toContain(cite);
      holds();
    }
    expect(d.split(`${EXPORT}:42-68,87-113`)).toHaveLength(3); // the Export bullet and the Play access answer
    for (const stale of [`${EXPORT}:32 `, `${EXPORT}:38-40`, `${EXPORT}:23,41`, `${ERASURE}:21,96`, `${EXPORT}:26-79`, `${ROUTES}:79,83`, `${ROUTES}:21-24,79,83`]) {
      expect(d).not.toContain(stale);
    }
    // R287-6, C287-4: the Play declaration's citations, re-anchored on the same code.
    const AUTH = 'backend/app/controllers/authController.js';
    const store = fs.readFileSync(path.join(REPO_ROOT, 'docs/store/play-health-connect-declaration.md'), 'utf8');
    const storeCites = [
      [`${ROUTES}:88 (medical-profile backfill)`, () => expect(span(ROUTES, 88)).toContain('requireConsent(HEALTH_CONSENT), healthBatchIngest')],
      [`${AUTH}:211-244;`, () => { expect(span(AUTH, 211)).toBe('exports.deleteAccount = async (req, res, next) => {'); expect(span(AUTH, 244)).toBe('};'); }],
      [`${ERASURE}:69-172 `, () => { expect(span(ERASURE, 69)).toBe('async function eraseUserChildData(userId, { emailHash } = {}) {'); expect(span(ERASURE, 157)).toContain('await ConsentRecord.deleteMany({ userId });'); expect(span(ERASURE, 158)).toContain('await purgeUserKeys(userId);'); expect(span(ERASURE, 163, 167)).toContain('publishAccountErased(userId)'); expect(span(ERASURE, 172)).toBe("}"); }],
      [`${EXPORT}:42-68,87-113;`, () => { expect(span(EXPORT, 42)).toBe('const COLLECTIONS = ['); expect(span(EXPORT, 87)).toBe('async function exportUserData(userId) {'); }],
    ];
    for (const [cite, holds] of storeCites) {
      expect(store).toContain(cite);
      holds();
    }
    for (const stale of [`${ROUTES}:81`, `${AUTH}:220-245`, `${ERASURE}:33-49`, `${EXPORT}:26-79`, `${ERASURE}:69-157`, 'routes/auth.js:24']) {
      expect(store).not.toContain(stale);
    }
  });
});

// Round 3 (the owner's rulings of 2026-12-22, the compliance and regulatory reviews of round 2 at dcb7d67). A sentence
// that states a decided rule the code does not follow yet carries `PENDING CODE FIX BE-n`. These tests tie each marker
// to the code fact that makes it necessary, and to the state of its TASKS row, so a marker can neither be dropped
// while the code still differs nor stand after its row is closed.
describe('round 3: the draft markers, the owner rulings of 2026-12-22 and the code facts they rest on', () => {
  const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
  const app = (rel) => fs.readFileSync(path.join(APP, rel), 'utf8');
  const DOCS = ['docs/PRIVACY_DECLARATIONS.md', 'docs/store/play-health-connect-declaration.md'];
  const docsText = () => DOCS.map(read).join('\n');
  const tasks = () => read('TASKS.md');
  const MARKER = /PENDING (?:CODE|COPY) FIX\s+`?\*{0,2}((?:BE|MB)-\d+)/g;
  const markers = (text = docsText()) => [...new Set([...text.matchAll(MARKER)].map((m) => m[1]))].sort();
  // The state of a TASKS row: ' ' open, 'x' closed, null no row.
  const rowState = (id) => {
    const m = tasks().match(new RegExp(`^- \\[( |x)\\] \`${id}\``, 'm'));
    return m ? m[1] : null;
  };

  it('both files open with the DRAFT banner and carry the grep item', () => {
    for (const rel of DOCS) {
      const text = read(rel);
      expect(text).toContain("> **DRAFT. Not for filing or publication while any `PENDING CODE FIX` or `PENDING COPY FIX` marker stands in this file or in");
      expect(text).toContain("grep -nE \"PENDING (CODE|COPY) FIX (B[E]|M[B])-\" docs/PRIVACY_DECLARATIONS.md docs/store/play-health-connect-declaration.md");
    }
  });

  it('every marker names a TASKS row that is open, and the markers are not vacuous', () => {
    const ids = markers();
    expect(ids.length).toBeGreaterThanOrEqual(7);
    const wrong = ids.filter((id) => rowState(id) !== ' ').map((id) => `${id}: ${rowState(id) === 'x' ? 'closed, its marker stands' : 'no row'}`);
    expect(wrong).toEqual([]);
  });

  it('every row the declarations cite resolves, and the header\'s next free IDs sit above each of them', () => {
    const cited = [...new Set(docsText().match(/\b(?:BE|MB|DAN|UI|OPS|ARCH)-\d{2,4}\b/g))];
    expect(cited.length).toBeGreaterThanOrEqual(20);
    expect(cited.filter((id) => rowState(id) === null)).toEqual([]);
    const header = tasks().split('\n').find((l) => l.startsWith('**Next free IDs:**'));
    for (const id of cited) {
      const [prefix, n] = id.split('-');
      const next = header.match(new RegExp(`\`${prefix}-(\\d+)\``));
      expect(next).toBeTruthy();
      expect(Number(n)).toBeLessThan(Number(next[1]));
    }
    // Every row the markers name is also a row of this file's own, never only a header mention.
    for (const id of markers()) expect(rowState(id)).not.toBeNull();
  });

  describe('a marker stands while the code still differs from the decided rule', () => {
    const stands = (id) => markers().includes(id);

    it('BE-560: Disconnect Spotify does not yet erase the tracks of a moment', () => {
      expect(stands('BE-560')).toBe(!/momentTracks/.test(app('services/privacy/spotifyErasure.js')));
    });

    it('BE-566: the consent screen still lists hrv, sleep and historical_access_182d', () => {
      const cats = read('mobile/KokonadaHealth/src/health/consentApi.ts');
      const list = cats.slice(cats.indexOf('export const HEALTH_CONNECT_DATA_CATEGORIES'), cats.indexOf('] as const'));
      expect(stands('BE-566')).toBe(/'hrv'|'sleep'|'historical_access_182d'/.test(list));
    });

    // BE-567, one assertion per trace. Each fact below is true while the code leaves that trace behind after a
    // withdrawal; while any is true the marker must stand, and it may be dropped only when every one has turned.
    // The row names the same traces, so a trace cannot be added to the row without a fact here.
    const BE567_TRACES = {
      'the `set:live:` heart-rate shifts': () => USER_KEY_NAMESPACES.some((ns) => ns.name === 'set-live' && ns.scope === 'account'),
      'the folded line shift': () => /lineShift: 0/.test(app('services/set/setEngine.js')) && USER_KEY_NAMESPACES.some((ns) => ns.name === 'set-live' && ns.scope === 'account'),
      'the `offer:set:` and `offer:user:` counters': () => (app('services/offers/offerEngine.js').match(/store\.purgeUser\(/g) || []).length === 1
        && /if \(scope === 'erase'\) \{ await store\.purgeUser\(k\); return; \}/.test(app('services/offers/offerEngine.js')),
      'the declined directions and body-match words': () => /declinedDirs/.test(app('services/offers/offerStore.js'))
        && !/declinedDirs/.test(app('services/offers/consentChannel.js')),
      '`Moment.offers.*`': () => Object.keys(require('../app/repositories/momentRepo')).filter((k) => /offer/i.test(k)).join() === 'mirrorOffers',
      'the Live mark in a `moodKey`': () => require('../app/services/privacy/sessionHealthPolicy').HEART_SESSION_SET.moodKey === 'bio:',
      'the marks that earlier withdrawals left': () => require('../app/services/privacy/sessionHealthPolicy').BIO_KEY_WITH_BAND.test('bio:') === false,
      '`bio:affect:` left by a job already running': () => !/bio:affect/.test(app('services/privacy/sessionHealthErasure.js')),
      'the `pool:` keys left by a generation already running': () => app('services/privacy/sessionHealthErasure.js').includes('`pool:${id}:${moodKey}`')
        && !app('services/privacy/sessionHealthErasure.js').includes('`pool:${id}:*`'),
    };

    it.each(Object.keys(BE567_TRACES))('BE-567 trace %s: the marker stands while the code leaves it behind', (name) => {
      if (BE567_TRACES[name]()) expect(stands('BE-567')).toBe(true);
    });

    it('BE-567: the marker stands exactly while some trace is left, and the row names every trace', () => {
      expect(stands('BE-567')).toBe(Object.values(BE567_TRACES).some((fact) => fact()));
      const rows = tasks().split('\n').filter((l) => /BE-567/.test(l) && !l.startsWith('- [ ] `MB-467`')).join('\n');
      for (const phrase of ['the heart-rate shifts', 'the folded line shift', '`offer:hr:`', '`offer:set:`', '`offer:user:`', 'the declined directions and body-match words', '`Moment.offers.*`', 'the `moodKey` and the marks earlier withdrawals left', '`bio:affect:`', 'the `pool:` heart-rate-band keys']) expect(rows).toContain(phrase);
      // The one trace the code already erases: the live set's sample goes on a withdrawal, as the declarations say.
      expect(app('services/offers/offerEngine.js')).toContain('await store.delSample(k, setId);');
    });

    it('BE-571, 572, 573: the declarations state the server half of track 3 as PENDING, with no track 3 line number', () => {
      for (const id of ['BE-571', 'BE-572', 'BE-573']) expect(markers()).toContain(id);
      expect(docsText()).not.toMatch(/params\.js:50/);
      expect(tasks().split('\n').filter((l) => /BE-568/.test(l)).join('\n')).not.toMatch(/params\.js:50/);
    });

    it('MB-467: the in-app copy still carries each wrong sentence the declarations mark, and the marker stands while any remains', () => {
      const dir = 'mobile/KokonadaHealth/src/i18n/v3/';
      const files = { strings: read(`${dir}strings.ts`), account: read(`${dir}strings.account.ts`) };
      const entry = (file, key) => files[file].split('\n').find((l) => l.trim().startsWith(`'${key}':`)) || '';
      const WRONG = [
        ['strings', 'spotify.intro', 'בניתוק ננסה להסיר אותה'],
        ['strings', 'spoff.body', 'ננסה להסיר את הרשימה'],
        ['account', 'del.spotify', 'ננסה להסיר גם את הרשימה'],
        ['strings', 'consent.s.what.body', 'תנודתיות הדופק (HRV)'],
        ['strings', 'consent.s.keep.body', '365 יום מהשימוש האחרון'],
        ['strings', 'consent.s.keep.body', 'קו הבסיס האישי: 90 יום מהקריאה האחרונה'],
        ['strings', 'consent.s.keep.body', 'נשמרים עד שמוחקים אותם'],
        ['account', 'vault.k.baselineFor', '90 יום מהקריאה האחרונה'],
        ['account', 'vault.k.tuningFor', '365 יום מהשימוש האחרון'],
        ['account', 'del.body', 'שלוש שנים'],
        ['account', 'doc.s.long.body', '3 שנים מהמחיקה'],
        ['account', 'doc.s.long.body', '[תקופה]'],
        ['strings', 'learned.rowsNote', 'לא לומדת מהדופק'],
        ['strings', 'wd.retryServer', 'ננסה שוב לבד'],
      ];
      const still = WRONG.filter(([file, key, text]) => entry(file, key).includes(text));
      // The keys exist (the check is not vacuous) and each wrong sentence is one the row names.
      for (const [file, key] of WRONG) expect(entry(file, key)).not.toBe('');
      expect(stands('MB-467')).toBe(still.length > 0);
      const row = tasks().split('\n').find((l) => l.startsWith('- [ ] `MB-467`')) + tasks().split('\n').find((l) => l.startsWith('  - where: `mobile/KokonadaHealth/src/i18n/v3/strings.ts:325'));
      for (const key of new Set(WRONG.map(([, k]) => k))) {
        // `vault.k.tuningFor` is named by its line, `strings.account.ts:150`; every other key by name.
        expect(row).toContain(key === 'vault.k.tuningFor' ? 'strings.account.ts:142,150,151' : `\`${key}\``);
      }
    });

    it('MB-467: a PENDING COPY FIX marker stands at each place the declarations name', () => {
      const at = (rel, anchor) => read(rel).split('\n').filter((l) => l.includes(anchor));
      const PLACES = [
        ['docs/PRIVACY_DECLARATIONS.md', '- **Disconnect Spotify:**'],
        ['docs/PRIVACY_DECLARATIONS.md', '| Health baseline / stored physiological profile'],
        ['docs/PRIVACY_DECLARATIONS.md', '| The session itself (`PlaylistSession`'],
        ['docs/PRIVACY_DECLARATIONS.md', '| Learning ledger (`LearningRow`'],
        ['docs/PRIVACY_DECLARATIONS.md', '| Account-deletion receipt (`DeletionReceipt`)'],
        ['docs/PRIVACY_DECLARATIONS.md', '  - **Health and fitness** → **Health info**'],
        ['docs/store/play-health-connect-declaration.md', '**Common purpose statement'],
      ];
      for (const [rel, anchor] of PLACES) {
        const found = at(rel, anchor);
        expect(found).toHaveLength(1);
        expect(found[0]).toMatch(/PENDING COPY FIX\s+\*{0,2}MB-467/);
      }
    });

    it('BE-568: the learning window is still 365 days, with a separate 16-17 constant', () => {
      expect(stands('BE-568')).toBe(/LEARN_RETENTION_DAYS_ADULT:\s*365/.test(app('services/set/params.js')));
    });

    it('BE-571: a moment\'s tracks still store the title and the artist', () => {
      expect(stands('BE-571')).toBe(/title: String\(t\.title/.test(app('repositories/momentRepo.js')));
    });

    it('BE-572: an answer to a moment past the window still writes a row that is born expired', () => {
      const ledger = app('services/learning/ledger.js');
      const write = ledger.slice(ledger.indexOf('async function writeAnswer'), ledger.indexOf('async function writeAnswer') + 900);
      const guarded = /expiresAt[^\n]*(?:<=|<|>)[^\n]*(?:Date\.now|new Date\(\))|(?:Date\.now|new Date\(\))[^\n]*(?:<=|<|>)[^\n]*expiresAt/.test(write);
      expect(stands('BE-572')).toBe(!guarded);
    });

    it('BE-573: RewardEvent and PersonalWeights still default to 365 days', () => {
      const old = /RETENTION_DAYS = Number\(process\.env\.\w+\) \|\| 365;/;
      expect(stands('BE-573')).toBe(old.test(app('models/RewardEvent.js')) || old.test(app('models/PersonalWeights.js')));
    });
  });

  it('item 1: Kokonada never deletes the playlist; the declarations say so and the code has no way to', () => {
    const privacy = doc();
    expect(privacy).toContain("Kokonada never deletes it, on a disconnect, on a refusal on Spotify's side or on an account deletion (owner ruling 2026-12-22). **PENDING COPY FIX MB-467: the in-app copy will say that the playlist stays in the user's Spotify and that the user can delete it there; today it says \"we will try to remove it\" (`spotify.intro`, `spoff.body`, `del.spotify`); true only once MB-467 lands.**");
    const playlist = app('services/spotifySessionPlaylist.js');
    expect(Object.keys(require('../app/services/spotifySessionPlaylist')).sort()).toEqual(['PLAYLIST_NAME', 'writeSessionPlaylist']);
    expect(playlist).not.toMatch(/followers|\.delete\(|method:\s*'DELETE'/);
    expect(app('services/privacy/spotifyErasure.js')).not.toMatch(/require\([^)]*spotifySessionPlaylist'\)|followers/);
    // MB-467 names every place whose copy promises the removal, including the digest's two copies.
    const row = tasks().split('\n').find((l) => l.startsWith('- [ ] `MB-467`'));
    for (const cite of ['strings.ts:443', 'strings.ts:460', 'strings.account.ts:194', 'docs/build-plan/digest/sheets.md:364', ':496', 'strings.account.ts:150', '`strings.ts:333', 'CONSENT_SCREEN_VERSION', 'CURRENT_CONSENT_VERSION']) expect(row).toContain(cite);
    const strings = read('mobile/KokonadaHealth/src/i18n/v3/strings.ts');
    expect(strings.split('\n')[442]).toContain("'spotify.intro'");
    expect(strings.split('\n')[459]).toContain("'spoff.body'");
    expect(read('mobile/KokonadaHealth/src/i18n/v3/strings.account.ts').split('\n')[193]).toContain("'del.spotify'");
    expect(strings.split('\n')[332]).toContain("'consent.s.keep.body'");
    expect(read('mobile/KokonadaHealth/src/i18n/v3/strings.account.ts').split('\n')[149]).toContain("'vault.k.tuningFor'");
  });

  it('item 2: the withdrawal scope is read broadly, keeps the grant ID and the ledger, and names the residuals', () => {
    const bullet = withdrawalBullet();
    for (const phrase of [
      'a withdrawal will erase every heart-rate-derived trace, read broadly (owner ruling 2026-12-22)',
      "the whole `moodKey` of a heart-rate session (null, so the Live mark `bio:` goes too, and the marks that earlier withdrawals left are cleared), `bio:affect:`, and the `pool:` heart-rate-band keys",
      "It keeps the learning ledger's rows from taps, answers and steers, which hold no heart rate, and the consent grant ID in a moment's plan, as proof of consent. A withdrawal also erases the learning ledger's `hr` rows (the step `hr-learning`; **PENDING CODE FIX BE-651**: true only once BE-651 lands). The activity chips the user chose stay, being the user's own choice (owner ruling 2026-12-22), and a profile a stopped job left is closed through `BE-027` and `BE-029`.",
      "Left over, and disclosed here: application logs (the `[consent-withdrawal]` line, `backend/app/services/privacy/consent.js:262-272`, names the user ID and counts), the `ConsentRecord` rows of the grant and of the withdrawal (kept until the account is deleted), database backups and the Atlas and Railway snapshots (their retention is unrecorded), and the event-log entries of the state recompute jobs (2 days).",
    ]) expect(bullet).toContain(phrase);
    const row = tasks().split('\n').find((l) => l.startsWith('- [ ] `BE-567`'));
    for (const phrase of ['read broadly (owner ruling 2026-12-22)', '`bio:`', '`bio:affect:`', '`pool:`', '`plan.consentGrantId`', 'application logs (the `[consent-withdrawal]` line', 'the Atlas and Railway snapshots', 'the `ConsentRecord` rows of the grant and of the withdrawal']) expect(row).toContain(phrase);
  });

  it('item 3: MomentTracks will hold IDs only (BE-571); the 29-day window is the code\'s today', () => {
    const row = retentionRows().find((l) => l.startsWith('| Tracks that played in a moment'));
    expect(row).toContain('**PENDING CODE FIX BE-571 — true only once BE-571 lands:** the row holds the provider\'s track ID only, with no title, artist or length, which History fetches from Spotify for display (owner ruling 2026-12-22); the 29-day window then holds IDs only.');
    expect(row).toContain('**29 days** after the row was written (`PROVIDER_CONTENT_MAX_DAYS`)');
    expect(rowState('BE-571')).toBe(' ');
  });

  it('items 5 and 6: one learning number, 90 days from the set it came from; an answer past it writes no row', () => {
    const row = retentionRows().find((l) => l.startsWith('| Learning ledger'));
    expect(row).toContain('**PENDING CODE FIX BE-568: one window, 90 days from the set it came from, for everyone (owner ruling 2026-12-22), as a single constant `LEARN_RETENTION_DAYS` (`backend/app/services/set/params.js` on track 3, `feat/bp-t3-set-learning`); true only once BE-568 lands.**');
    expect(row).toContain('**PENDING CODE FIX BE-572:** an answer to a moment older than this window is kept on the moment, and no learning row is written for it (owner ruling 2026-12-22)');
    for (const model of ['RewardEvent', 'PersonalWeights']) {
      const r = retentionRows().find((l) => l.includes(`(\`${model}\`)`));
      expect(r).toContain('**PENDING CODE FIX BE-573: 90 days of INACTIVITY (owner ruling 2026-12-22); true only once BE-573 lands**');
    }
    // The code today: the constants the sentences name.
    const params = app('services/set/params.js');
    expect(params).toContain('LEARN_RETENTION_DAYS_ADULT: 365,');
    expect(params).toContain('LEARN_RETENTION_DAYS_MINOR: 90,');
  });

  it('item 7: moments are kept until the user deletes them, disclosed, with a limit decided before an EU/UK launch', () => {
    const row = retentionRows().find((l) => l.startsWith('| A moment (`Moment`'));
    expect(row).toContain('kept until the user deletes it or the account is deleted (owner ruling 2026-12-22: no time limit for now; a limit is decided before an EU/UK launch, TASKS `DAN-166`)');
    expect(app('models/Moment.js')).not.toMatch(/expireAfterSeconds|expires:/);
    expect(read('docs/store/play-health-connect-declaration.md')).toContain('| Retention of moments | A moment (the mood taps, the plan, the answers) is kept until the user deletes it or the account (owner ruling 2026-12-22: no time limit for now; a limit is decided before an EU/UK launch, TASKS `DAN-166`). |');
    expect(rowState('DAN-166')).toBe(' ');
  });

  it('compliance 7: the 30-day Health Connect window counts from the first grant, and a reinstall resets it', () => {
    expect(read('docs/store/play-health-connect-declaration.md')).toContain('Health Connect counts those 30 days from the date the user first granted the heart-rate permission, so a reinstall, which clears the grant, starts the window again.');
    expect(doc()).toContain('The 30 days the app reads on connect count from the date the user first granted the heart-rate permission, so a reinstall, which clears the grant, starts the window again.');
    expect(read('mobile/KokonadaHealth/src/health/config.ts')).toMatch(/HISTORY_DAYS\s*=\s*30/);
  });

  it('compliance 4: the Apple label is a DRAFT while iOS is frozen, and lists no HRV or sleep', () => {
    const apple = section(doc(), 'Apple App Store — Privacy Nutrition Labels');
    expect(apple).toContain('- **DRAFT, not filed while iOS is frozen.**');
    expect(apple).toContain('Health & Fitness → **Health** (heart rate) and **Fitness** (resting heart rate)');
    expect(apple).not.toMatch(/\(heart rate, HRV, sleep\)/);
  });

  it('regulatory 1-4: HRV and sleep have a per-source table, and the code facts in it hold', () => {
    const d = doc();
    expect(d).toContain('| Source | Heart rate | Resting heart rate | HRV | Sleep |');
    for (const source of ['Android Health Connect (the shipped app)', 'Apple HealthKit', 'Garmin (server to server, not yet reachable)', 'Suunto webhook, watch and Bluetooth strap']) expect(d).toContain(`| ${source} |`);
    // The shipped client sends neither: no hrv or sleep sample type is built in the mapper.
    const mapper = read('mobile/KokonadaHealth/src/health/mapToBackend.ts');
    expect(mapper).not.toMatch(/type:\s*'(?:hrv|sleep)/);
    // The server's Health Connect path maps heart rate, resting heart rate and hrv; a sleep sample is dropped.
    const adapter = app('services/wearable/adapter.js');
    const map = adapter.slice(adapter.indexOf('const HEALTH_METRIC_MAP = {'), adapter.indexOf('};', adapter.indexOf('const HEALTH_METRIC_MAP = {')));
    expect(map).toMatch(/hrv:/);
    expect(map).not.toMatch(/sleep_/);
    // Garmin stores resting heart rate only (DEC-211).
    expect(adapter).toMatch(/const rhr = Number\(s\.restingHeartRateInBeatsPerMinute\);/);
    // The HealthKit contract accepts hrv and the sleep types; there is no HealthKit client in the app.
    expect(app('services/wearable/healthBatchContract.js')).toMatch(/'hrv',\s*\n\s*'sleep_deep'/);
    expect(JSON.parse(read('mobile/KokonadaHealth/package.json')).dependencies).not.toHaveProperty('react-native-health');
    // The consent screen's list is the one BE-566 marks wrong.
    expect(d).toContain('The consent screen\'s category list still names `hrv`, `sleep` and `historical_access_182d` (**PENDING CODE FIX BE-566**');
  });

  it('regulatory 1-5: what the v3 app sends of the typed words, and what the server does with them', () => {
    // The v3 wire has no field for a note; the moments client says journal words never leave the phone.
    const wire = read('mobile/KokonadaHealth/src/net/wire.ts');
    expect(wire).not.toMatch(/textPrompt|contextPrompt|journalText|noteText/);
    expect(read('mobile/KokonadaHealth/src/net/momentsApi.ts').split('\n').slice(0, 3).join('\n')).toContain('journal\n// words never leave the phone');
    // The v2 client still sends the typed text in emotion_update; the server admits it and drops it on arrival.
    // Round 5 (REG 4-1): the send is the one BE-650 marks; the line is pinned while the send is reachable.
    if (/emit\(\s*'emotion_update',\s*\{[^}]*\btextPrompt\b/.test(read('mobile/KokonadaHealth/src/net/socketClient.ts'))) {
      expect(read('mobile/KokonadaHealth/src/net/socketClient.ts')).toContain('textPrompt: finalizePrompt(intent.textPrompt),');
    }
    const bh = app('sockets/biometricHandler.js');
    expect(bh).toContain("    // DEC-208 / DEC-215: the journal's words never shape a set, so the server does not hold them.\n    state.lastTextPrompt  = '';");
    expect(bh).toContain("    const note = '';");
    expect(bh).toContain('if (!set) writes.push(PlaylistSession.create({');
    // The declaration says exactly that on the free-text row.
    const row = retentionRows().find((l) => l.includes('`PlaylistSession.contextPrompt`'));
    expect(row).toContain('At this head no run writes one: the v3 wire has no field for a note');
    expect(row).toContain('The field holds only a row written before DEC-208 and DEC-215.');
  });
});

// Round 4 (the owner's rulings of 2026-12-22, round 3, and the reviews of round 3 at 63bdc3e). The gate that stops a
// filing is a grep and a set of markers; these tests make the gate see every marker, make each decided sentence true
// of the code it cites, and pin the statements the reviews asked for.
describe('round 4: the gate sees every marker, and the statements rest on the code', () => {
  const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
  const app = (rel) => fs.readFileSync(path.join(APP, rel), 'utf8');
  const DOCS = ['docs/PRIVACY_DECLARATIONS.md', 'docs/store/play-health-connect-declaration.md'];
  const PD = 'docs/PRIVACY_DECLARATIONS.md';
  const PLAY = 'docs/store/play-health-connect-declaration.md';
  const tasks = () => read('TASKS.md');
  const taskRow = (id) => {
    const lines = tasks().split('\n');
    const i = lines.findIndex((l) => l.startsWith(`- [ ] \`${id}\``));
    if (i < 0) return null;
    const out = [lines[i]];
    for (let j = i + 1; j < lines.length && lines[j].startsWith('  - '); j += 1) out.push(lines[j]);
    return out.join('\n');
  };
  const MARKER = /PENDING (CODE|COPY) FIX\s+`?\*{0,2}((?:BE|MB)-\d+)/g;
  // The checklist's own grep, word for word: what a person running it sees.
  const GATE_GREP = /PENDING (CODE|COPY) FIX (B[E]|M[B])-/;
  const gateGrepLine = 'grep -nE "PENDING (CODE|COPY) FIX (B[E]|M[B])-" docs/PRIVACY_DECLARATIONS.md docs/store/play-health-connect-declaration.md';
  const verifyGrepLine = 'grep -nE "NEEDS VERIFICAT[I]ON|⟨OWNE[R]" docs/PRIVACY_DECLARATIONS.md docs/store/play-health-connect-declaration.md';
  const OPEN_ITEM = /NEEDS VERIFICAT[I]ON|⟨OWNE[R]/;

  it('the checklist grep finds every marker, a CODE marker names a BE row and a COPY marker an MB row, and no marker is bare', () => {
    let seen = 0;
    for (const rel of DOCS) {
      const text = read(rel);
      for (const m of text.matchAll(MARKER)) {
        seen += 1;
        // The grep sees it: the same place matches the gate's pattern, so a marker cannot hide from the checklist.
        expect(GATE_GREP.test(text.slice(m.index, m.index + 40))).toBe(true);
        expect(m[2].startsWith(m[1] === 'CODE' ? 'BE-' : 'MB-')).toBe(true);
      }
      // Every mention of the words that is not in backticks (the banner and the hold name the marker kind) carries a row.
      for (const m of text.matchAll(/PENDING (?:CODE|COPY) FIX/g)) {
        if (text[m.index - 1] === '`') continue;
        expect(text.slice(m.index, m.index + 60)).toMatch(/^PENDING (?:CODE|COPY) FIX\s+`?\*{0,2}(?:BE|MB)-\d+/);
      }
    }
    expect(seen).toBeGreaterThanOrEqual(20);
    // The COPY kind is used (the gate is not the old BE-only one).
    expect(DOCS.map(read).join('\n')).toMatch(/PENDING COPY FIX\s+\*{0,2}MB-467/);
  });

  it('both files carry the verification grep, and it finds the real open items without matching itself', () => {
    for (const rel of DOCS) expect(read(rel)).toContain(verifyGrepLine);
    let hits = 0;
    for (const rel of DOCS) {
      for (const l of read(rel).split('\n')) {
        if (!OPEN_ITEM.test(l)) continue;
        hits += 1;
        // A checklist item never matches its own grep.
        expect(l.startsWith('- [ ]')).toBe(false);
      }
    }
    expect(hits).toBeGreaterThanOrEqual(5);
    expect(read(PD)).toContain('- [ ] No open verification or owner placeholder stands: `' + verifyGrepLine + '`');
    expect(read(PLAY)).toContain('- [ ] No open verification or owner placeholder stands: `' + verifyGrepLine + '`');
    // The banner names the marker kinds, in both files.
    for (const rel of DOCS) expect(read(rel)).toContain('`PENDING CODE FIX` or `PENDING COPY FIX` marker stands in this file or in');
    expect(gateGrepLine).toContain('PENDING (CODE|COPY) FIX');
  });

  it('the first filing covers the v3 app only: both files say so, the words stay on the phone in v3, and no typed-text declaration is made', () => {
    expect(read(PD)).toContain('**The first store filing covers the v3 app only (owner ruling 2026-12-22).** The v2 client is still compiled into the v3 build as its sign-in fallback and its socket client sends the typed words in `emotion_update`, which the server drops on arrival; the owner ruled that this send is removed from the release build (**PENDING CODE FIX BE-650**: true only once BE-650 lands), so no typed-text declaration is made, and the words a user writes stay on the phone in v3 (see the free-text row in **Retention**).');
    expect(read(PLAY)).toContain('**The first filing covers the v3 app only (owner ruling 2026-12-22):** the v2 client is still compiled into the build as its sign-in fallback and its socket client sends the typed words, which the server drops; the owner ruled that this send is removed from the release build (**PENDING CODE FIX BE-650**: true only once BE-650 lands), so no typed-text declaration is made.');
    expect(read(PLAY)).toContain('- [ ] No v2 send of the typed words is reachable in the uploaded build (`BE-650` closed), and no typed-text declaration is made (owner ruling 2026-12-22).');
    const free = section(read(PD), 'Retention').split('\n').find((l) => l.includes('`PlaylistSession.contextPrompt`'));
    expect(free).toContain('The first store filing covers the v3 app only (owner ruling 2026-12-22): no typed-text declaration is made once the send is removed, and the words a user writes stay on the phone in v3.');
    // The v2 text is not declared as collected: the Data safety rows name no typed text.
    expect(read(PLAY)).not.toMatch(/\| Typed text|typed text \|/i);
    // The code fact: the v3 wire has no field for a note (the sentence the filing rests on).
    expect(read('mobile/KokonadaHealth/src/net/wire.ts')).not.toMatch(/textPrompt|contextPrompt|noteText/);
    // The Playlist row says the v2 text is a row written before DEC-208 and DEC-215 only.
    const inventory = read(PD).split('\n').find((l) => l.startsWith('| Playlist history & serve events'));
    expect(inventory).toContain('`PlaylistSession.contextPrompt` (free text) is written by no current run; a row written before DEC-208 and DEC-215 can still hold the user\'s text');
  });

  it('the journal\'s 30 days on the phone is unverified: a row, an open item in the free-text row, and no journal store in the app', () => {
    const row = taskRow('MB-488');
    expect(row).toContain('no code that stores or removes journal words was found in the app');
    expect(read(PD)).toContain('(TASKS `MB-488`). <!-- NEEDS VERIFICATION: the 30-day removal of journal words on the phone (TASKS MB-488)');
    // The code fact: only the wire, the moments client and the strings mention the journal in the app's source.
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) return e.name === '__tests__' ? [] : walk(p);
      return /\.tsx?$/.test(e.name) ? [p] : [];
    });
    const mentions = walk(path.join(REPO_ROOT, 'mobile/KokonadaHealth/src')).filter((f) => /journal/i.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(path.join(REPO_ROOT, 'mobile/KokonadaHealth/src'), f).replace(/\\/g, '/')).sort();
    expect(mentions).toEqual(['i18n/v3/strings.account.ts', 'net/momentsApi.ts', 'net/wire.ts']);
    // The row names the next free ID above it, and track 3's MB-487 is not cited by the declarations.
    const header = tasks().split('\n').find((l) => l.startsWith('**Next free IDs:**'));
    expect(Number(header.match(/`MB-(\d+)`/)[1])).toBeGreaterThan(488);
    expect(DOCS.map(read).join('\n')).not.toContain('MB-487');
  });

  it('the push token: the server accepts the field and stores none, and the shipped app sends none', () => {
    const auth = app('controllers/authController.js').split('\n');
    expect(auth[102]).toContain('R-31: no push token is stored (no FCM); a device token in the body is ignored.');
    const pkg = JSON.parse(read('mobile/KokonadaHealth/package.json')).dependencies;
    for (const dep of Object.keys(pkg)) expect(dep).not.toMatch(/firebase|notifee|expo-notifications|push-notification|onesignal/i);
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) return e.name === '__tests__' ? [] : walk(p);
      return /\.tsx?$/.test(e.name) ? [p] : [];
    });
    const sends = walk(path.join(REPO_ROOT, 'mobile/KokonadaHealth/src')).filter((f) => /deviceToken|pushToken/.test(fs.readFileSync(f, 'utf8')));
    expect(sends).toEqual([]);
    expect(read(PD)).toContain('the server accepts a device token in the sign-in body and stores none (`backend/app/controllers/authController.js:103`, `backend/tests/auth.noPushTokens.test.js`); the shipped app sends none (no push library and no `deviceToken` field in `mobile/KokonadaHealth/src`)');
    expect(read(PD)).not.toContain('the sign-in receives the app\'s device token');
    expect(read(PD)).not.toContain('the sign-in still receives one from the app');
    expect(read(PLAY)).not.toContain('the sign-in receives one and stores none');
  });

  it('the manifest\'s other permissions are explained in the Play declaration, with the service type the manifest declares', () => {
    const manifest = read('mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml');
    const store = read(PLAY);
    for (const perm of ['POST_NOTIFICATIONS', 'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_CONNECTED_DEVICE', 'USE_BIOMETRIC', 'INTERNET']) {
      expect(manifest).toContain(`android.permission.${perm}"`);
      expect(store).toContain(`\`${perm}\``);
    }
    expect(manifest).toContain('android:foregroundServiceType="connectedDevice"');
    expect(store).toContain('the set\'s foreground service of type `connectedDevice`, kept up only while a set plays with a paired heart-rate strap');
    expect(store).toContain('it is not push messaging, because Kokonada sends no push and stores no push token (R-31)');
    expect(store).toContain('the fingerprint or face stays with the operating system and the app stores no biometric template');
    expect(store).toContain('<!-- NEEDS VERIFICATION: the Play Console\'s foreground service permissions declaration (type `connectedDevice`');
  });

  it('personalization: the learning reward derives from the heart-rate slope, and every heart-rate purpose list says so', () => {
    const dispatch = app('services/learning/rewardDispatch.js').split('\n');
    expect(dispatch.slice(29, 31).join('\n')).toContain('the reward can come from the heart-rate slope');
    const pd = read(PD);
    const store = read(PLAY);
    expect(pd.split('\n').find((l) => l.startsWith('  - **Health and fitness** → **Health info**'))).toContain('Purposes: App functionality and Personalization (owner ruling 2026-12-22: the learning reward is derived from the heart-rate slope, `backend/app/services/learning/rewardDispatch.js:30-31`).');
    expect(pd).toContain('and personalization (owner ruling 2026-12-22): the learning reward that adjusts later sets can be derived from the heart-rate slope (`backend/app/services/learning/rewardDispatch.js:30-31`; see the learning jobs row in **Retention**).');
    expect(pd).toContain('and for personalization: the learning reward can be derived from the heart-rate slope');
    expect(pd).toContain('so Product Personalization is added to App Functionality (owner ruling 2026-12-22)');
    expect(store).toContain('"Kokonada reads your heart rate and resting heart rate solely to show you one word about your body, to offer you a change to the music that happens only if you accept it, to keep your own baseline, and to personalize later sets from how you respond.');
    expect(store).toContain('(4) **personalization**: the learning reward that\nadjusts later sets can be derived from the heart-rate slope');
    expect(store).toContain('with the purposes **App functionality** and **Personalization**');
    const mb = taskRow('MB-467');
    expect(mb).toContain('(3) Heart-rate purposes add Personalization (owner ruling 2026-12-22)');
    // The old purposes-only sentence is gone from both files.
    expect(pd).not.toContain('Purpose: App functionality. Linked to user. **Optional: Yes**');
    expect(store).not.toContain('and to keep your own baseline. The data is used');
  });

  it('the Garmin cite points at the code it names, and the Optional answer is an instruction to the filer', () => {
    const adapter = app('services/wearable/adapter.js').split('\n').slice(269, 279).join('\n');
    expect(adapter).toContain("case 'dailies'");
    expect(adapter).toContain('restingHeartRateInBeatsPerMinute');
    expect(read(PD)).toContain('| Garmin (server to server, not yet reachable) | not stored (DEC-211) | stored, from the daily summary only (`adapter.js:270-279`) |');
    expect(read(PD)).not.toContain('262-275');
    expect(read(PD)).toContain('**Optional: Yes** (in the Console, select "Optional" for both types), for the mood-only path only');
    expect(read(PLAY)).toContain('| Is data collection optional? | **Yes** (select "Optional" in the Console for Health info and Fitness info), for the mood-only path only');
  });

  it('learning has two clocks, and the declarations and the copy row name both', () => {
    const pd = read(PD);
    expect(pd).toContain('Learning has two clocks (owner ruling 2026-12-22): this row is kept 90 days from the set it came from and a use does not renew it; `RewardEvent` and `PersonalWeights` are kept until 90 days pass with no use, and each use renews them (see their rows).');
    expect(pd).toContain('**PENDING COPY FIX MB-467: the in-app copy will name both clocks, and will no longer say that Kokonada does not learn from heart rate; true only once MB-467 lands.**');
    // The code facts: LearningRow expires at a fixed date from the moment's creation; the other two renew on update.
    expect(app('services/learning/ledger.js')).toContain('return new Date(facts.createdAt.getTime() + days * DAY_MS);');
    expect(app('models/LearningRow.js')).toContain('learningRowSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });');
    expect(app('models/RewardEvent.js')).toContain('rewardEventSchema.index({ updatedAt: 1 }, { expireAfterSeconds');
    expect(app('models/PersonalWeights.js')).toContain('personalWeightsSchema.index({ updatedAt: 1 }, { expireAfterSeconds');
    const mb = taskRow('MB-467');
    expect(mb).toContain('(2) Learning names both clocks (owner ruling 2026-12-22): `LearningRow` is 90 days from the set it came from, fixed (`BE-568`), and `RewardEvent` and `PersonalWeights` are 90 days of inactivity, renewed by use (`BE-573`).');
    expect(taskRow('BE-573')).toContain('the `PersonalWeights` row\'s prose in `docs/PRIVACY_DECLARATIONS.md` ("an overlay nobody has reinforced for a year") says 90 days');
    expect(pd).toContain('an overlay nobody has reinforced for a year');
  });

  it('MB-467 carries every string the reviews listed, and MB-415 names the right key', () => {
    const mb = taskRow('MB-467');
    for (const cite of [
      '`consent.s.what.body` (`strings.ts:325`)', '`consent.s.sees.body` (`strings.ts:331`)', '`consent.s.keep.body` (`strings.ts:333`)', '`vault.k.wordsFor` (`strings.account.ts:142`)',
      '`vault.k.baselineFor`, `strings.account.ts:153`', '`strings.ts:333,369`', '`strings.account.ts:294`', '`del.body` (`strings.account.ts:192`)', '`doc.s.long.body` (`strings.account.ts:294`)',
      '"[period]"', '`wd.body` (`strings.ts:346`)', '`wd.retryServer` (`strings.ts:354`)', '`learned.rowsNote` (`strings.ts:369`)',
      '(5) The baseline: the copy says it is kept "until you withdraw or delete the account" (owner ruling 2026-12-22)',
      '(6) Sessions are kept until the user deletes the account, not "until you delete them": no route deletes a single session',
      '(7) The "3-year record"', 'only the nameless 30-day `DeletionReceipt` (owner ruling 2026-12-22)',
      '(4) Words: the first store filing covers the v3 app only (owner ruling 2026-12-22)',
    ]) expect(mb).toContain(cite);
    // The keys and lines MB-467 cites hold the keys it names.
    const strings = read('mobile/KokonadaHealth/src/i18n/v3/strings.ts').split('\n');
    const account = read('mobile/KokonadaHealth/src/i18n/v3/strings.account.ts').split('\n');
    for (const [n, key] of [[325, 'consent.s.what.body'], [331, 'consent.s.sees.body'], [333, 'consent.s.keep.body'], [346, 'wd.body'], [354, 'wd.retryServer'], [367, 'learned.keep'], [368, 'learned.keepMinor'], [369, 'learned.rowsNote'], [443, 'spotify.intro'], [460, 'spoff.body']]) expect(strings[n - 1]).toContain(`'${key}'`);
    for (const [n, key] of [[142, 'vault.k.wordsFor'], [150, 'vault.k.tuningFor'], [151, 'vault.k.tuningMinor'], [153, 'vault.k.baselineFor'], [192, 'del.body'], [194, 'del.spotify'], [294, 'doc.s.long.body']]) expect(account[n - 1]).toContain(`'${key}'`);
    // The sessions row: no route deletes a single session (the claim the copy row rests on).
    const walkJs = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkJs(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    const routeFiles = walkJs(path.join(APP, 'routes')).filter((f) => f.endsWith('.js'));
    expect(routeFiles.length).toBeGreaterThan(5);
    const routes = routeFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
    expect(routes).toMatch(/\.delete\(\s*['"`]/);
    expect(routes).not.toMatch(/\.delete\(\s*['"`][^'"`]*(?:session|playlist|history)/i);
    // The row for the 3-year record: no consent or deletion record is kept apart from the receipt.
    expect(read(PD)).toContain('It is the only record of a deletion: no record of the consent or of the deletion itself is kept for three years, and none names the user.');
    expect(taskRow('MB-415')).toContain('`consent.s.what.body` carries the prototype\'s "up to 90 days" of history');
    expect(taskRow('MB-415')).not.toContain('`consent.s.keep.body` carries');
  });

  it('the baseline and the sessions: statements, and the hard gate through BE-027 and BE-029', () => {
    const pd = read(PD);
    expect(pd).toContain('The in-app copy will say that the baseline is kept until the user withdraws health-data consent or deletes the account (owner ruling 2026-12-22); a time limit is decided separately (`BE-027`).');
    expect(pd).toContain('is a hard gate before filing, closed through `BE-027` and `BE-029` (owner ruling 2026-12-22)');
    expect(pd).toContain('The app has no route that deletes a single session; the user\'s only delete of sessions is the account\'s.');
    expect(app('models/MedicalProfile.js')).not.toMatch(/expireAfterSeconds/);
  });

  it('the Live mark, as the declarations now state it, and the Spotify written ask in G-1', () => {
    const pd = read(PD);
    expect(pd).toContain('**PENDING CODE FIX BE-567: a withdrawal will clear the whole `moodKey` of a heart-rate session (null, not the mark `bio:`), and the same step clears the marks that earlier withdrawals left; History then lists the session as "A moment" with source manual and cannot tell which sessions were heart-rate sessions (owner ruling 2026-12-22, read broadly); true only once BE-567 lands. Until then the key keeps the mark and History lists the session as "A moment" (Live).**');
    expect(pd).not.toContain('will erase the Live mark (`bio:`) too');
    expect(pd).toContain('the mark that a session was Live (the whole `moodKey` goes with BE-567; until it lands the key keeps the mark)');
    // G-1 holds BE-560 and BE-571 in all three places, and the written ask is a checklist item and a row.
    for (const text of [read(PD), read(PLAY)]) expect(text).toMatch(/G-1[^\n]*`BE-560` and `BE-571` in the same release/);
    expect(taskRow('BE-560')).toContain('release gate G-1: track 3 never reaches production or a store listing without it and `BE-571` in the same release');
    expect(pd).toContain('- [ ] Spotify has answered in writing (TASKS `DAN-167`) whether IDs only, for up to 29 days, is within its terms; 29 days is treated as a maximum until it does.');
    expect(read(PLAY)).toContain('- [ ] Spotify has answered in writing (TASKS `DAN-167`)');
    expect(taskRow('DAN-167')).toContain('ask Spotify in writing, before launch');
    expect(pd).toContain('**Spotify\'s terms:** whether storing IDs only, for up to 29 days, is within Spotify\'s terms for stored Spotify Content (Developer Terms IV.3.1.1) is not confirmed; Kokonada asks Spotify in writing before launch and treats 29 days as a maximum (TASKS `DAN-167`).');
    expect(taskRow('BE-571')).toContain('Spotify\'s written answer is `DAN-167`; release gate G-1 holds `BE-560` and `BE-571` in the same release as track 3');
    // The play gate carries the owner's open items that the advisories asked for.
    for (const item of ['(TASKS `DAN-166`)', '(TASKS `BE-565`)']) expect(read(PLAY)).toContain(item);
  });

  it('BE-567 and BE-565: the done-when, the residuals and the standing treatment', () => {
    const row = taskRow('BE-567');
    expect(row).toContain('the `ConsentRecord` rows of the grant and of the withdrawal, database backups, the Atlas and Railway snapshots (their retention is unrecorded)');
    expect(row).toContain('the `[consent-withdrawal]` line, `backend/app/services/privacy/consent.js:262-272`');
    expect(row).toContain('with the superseded items removed from the lists that say what a withdrawal does not remove');
    expect(row).toContain('The activity chips the user chose stay (owner ruling 2026-12-22), and a `MedicalProfile` left by a stopped job is a hard gate through `BE-027` and `BE-029`.');
    // The code fact: the log line the residual names, at the lines it names.
    const consent = app('services/privacy/consent.js').split('\n');
    // Round 5 (REG 4-5, ruling 5): while the line names the raw id the cite holds and BE-652's marker stands; track 4 turns both.
    if (/\[consent-withdrawal\] user=\$\{userId\}/.test(consent.join('\n'))) {
      expect(consent.slice(261, 272).join('\n')).toContain('[consent-withdrawal] user=${userId} purpose=${purpose}');
    } else {
      expect(consent.join('\n')).toContain('userLogId');
    }
    expect(taskRow('BE-565')).toContain('to treat them as health data in every market, which is the standing treatment');
    expect(read(PD)).toContain('the traces are treated as health data in every market (owner ruling 2026-12-22), and whether the law agrees is a question for counsel (TASKS `BE-565`)');
    expect(read(PD)).not.toContain('the legal classification stays open');
  });
});

// Round 5 (the owner's rulings of 2026-12-22, round 4 and 4c, and the compliance and regulatory reviews of round 4 at
// feaaa3d). Each test ties a sentence of the drafts to the code fact it rests on, so a sentence can neither outlive its fact
// nor be dropped while the fact stands.
describe('round 5: cites that hold, the v2 send, heart-rate learning, backups and logs', () => {
  const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
  const app = (rel) => fs.readFileSync(path.join(APP, rel), 'utf8');
  const PD = 'docs/PRIVACY_DECLARATIONS.md';
  const PLAY = 'docs/store/play-health-connect-declaration.md';
  const MANIFEST = 'mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml';
  const MOBILE = 'mobile/KokonadaHealth/';
  const tasks = () => read('TASKS.md');
  // A row in either state, with its indented block.
  const anyRow = (id) => {
    const lines = tasks().split('\n');
    const i = lines.findIndex((l) => l.startsWith(`- [ ] \`${id}\``) || l.startsWith(`- [x] \`${id}\``));
    if (i < 0) return null;
    const out = [lines[i]];
    for (let j = i + 1; j < lines.length && lines[j].startsWith('  - '); j += 1) out.push(lines[j]);
    return out.join('\n');
  };
  const MARKER = /PENDING (?:CODE|COPY) FIX\s+`?\*{0,2}((?:BE|MB)-\d+)/g;
  const stands = (id) => [PD, PLAY].some((rel) => [...read(rel).matchAll(MARKER)].some((m) => m[1] === id));
  const lineSpan = (rel, from, to = from) => read(rel).split('\n').slice(from - 1, to).join('\n');
  const walkJs = (dir) => fs.readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walkJs(path.join(dir, e.name)) : [path.join(dir, e.name)]))
    .filter((f) => f.endsWith('.js'));
  const retentionRowsOf = (markdown) => section(markdown, 'Retention').split('\n').filter((l) => l.startsWith('|'));
  const C_BACKUPS = "<!-- NEEDS VERIFICATION: the retention of backups, snapshots and logs is unrecorded (DAN-174, DAN-175, DAN-176; the Retention row that lists them); the Washington Attorney General's My Health My Data FAQ is read as treating deletion as covering backups (the regulatory-researcher's reading of 2026-12-22, atg.wa.gov FAQ 7, fetched 2026-12-23: deletion covers archived or backup systems; RCW 19.373.040's delay allowance for backups: UNRETRIEVED). -->";

  // C4-1: every manifest cite is checked against the manifest, and the stale ones are gone.
  it('C4-1: each AndroidManifest.xml cite in the drafts names lines that hold what the cite says', () => {
    const span = (from, to = from) => lineSpan(MANIFEST, from, to);
    const HOLDS = {
      '4-12': () => {
        expect(span(4)).toContain('android.permission.INTERNET');
        expect(span(11)).toContain('android.permission.health.READ_HEART_RATE"');
        expect(span(12)).toContain('android.permission.health.READ_RESTING_HEART_RATE');
      },
      '19-21': () => {
        expect(span(19)).toContain('android.permission.BLUETOOTH" android:maxSdkVersion="30"');
        expect(span(20)).toContain('android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30"');
        expect(span(21)).toContain('android.permission.ACCESS_FINE_LOCATION" android:maxSdkVersion="30"');
      },
      '25-26': () => {
        expect(span(25)).toContain('uses-permission-sdk-23 android:name="android.permission.ACCESS_FINE_LOCATION" tools:node="remove"');
        expect(span(26)).toContain('uses-permission-sdk-23 android:name="android.permission.ACCESS_COARSE_LOCATION" tools:node="remove"');
      },
      '101-122': () => {
        expect(span(101)).toContain('The privacy policy, as Health Connect opens it');
        expect(span(103, 109)).toContain('androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE');
        expect(span(113, 117)).toContain('android:name="ViewPermissionUsageActivity"');
        expect(span(122)).toContain('</activity-alias>');
      },
      '33-39,93-96': () => {
        for (const perm of ['POST_NOTIFICATIONS', 'FOREGROUND_SERVICE"', 'FOREGROUND_SERVICE_CONNECTED_DEVICE', 'USE_BIOMETRIC']) expect(span(36, 39)).toContain(`android.permission.${perm}`);
        expect(span(93, 96)).toContain('android:foregroundServiceType="connectedDevice"');
      },
    };
    let seen = 0;
    for (const rel of [PD, PLAY]) {
      for (const m of read(rel).matchAll(/AndroidManifest\.xml:([0-9][0-9,-]*[0-9])/g)) {
        seen += 1;
        expect(Object.keys(HOLDS)).toContain(m[1]);
        HOLDS[m[1]]();
      }
    }
    expect(seen).toBeGreaterThanOrEqual(8);
    for (const stale of ['AndroidManifest.xml:70-95', 'AndroidManifest.xml:28-33']) {
      expect(read(PD)).not.toContain(stale);
      expect(read(PLAY)).not.toContain(stale);
    }
    // The location note and the Play note cite the cap and the removal by their own lines.
    for (const rel of [PD, PLAY]) {
      expect(read(rel)).toContain('the cap: mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:19-21 (`ACCESS_FINE_LOCATION` with `maxSdkVersion="30"` at :21); the removal of the two library entries: mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:25-26');
    }
    expect((read(PLAY).match(/AndroidManifest\.xml:101-122/g) || []).length).toBe(2);
  });

  // C4-2: the demo video of the foreground service declaration.
  it('C4-2: Health Connect needs no video, the foreground service declaration does, and the owner records it (DAN-173)', () => {
    const store = read(PLAY);
    expect(store).not.toContain('Demo video~~');
    expect(store).not.toMatch(/not required \(Health Connect background read/);
    const item = store.split('\n').find((l) => l.startsWith('- [ ] **Demo video for the foreground service declaration.**'));
    expect(item).toBeTruthy();
    for (const phrase of [
      'None is needed for Health Connect (background read is not requested; the app is foreground-only)',
      "Play's foreground service permissions declaration for `FOREGROUND_SERVICE_CONNECTED_DEVICE` (type `connectedDevice`; Play Console Help answer 13392821)",
      'needs a video that shows in-app pairing of the heart-rate strap',
      'The owner records it on his phone at the final real-phone pass (`DAN-173`)',
    ]) expect(item).toContain(phrase);
    // The code facts: the manifest declares the permission and a service of that type.
    const manifest = read(MANIFEST);
    expect(manifest).toContain('android.permission.FOREGROUND_SERVICE_CONNECTED_DEVICE"');
    expect(manifest).toContain('android:foregroundServiceType="connectedDevice"');
    expect(manifest).toContain('<uses-feature android:name="android.software.companion_device_setup" android:required="false" />');
    const row = anyRow('DAN-173');
    expect(row).toMatch(/^- \[ \] `DAN-173` `P1`/);
    for (const phrase of ['13392821', 'real-phone pass', 'in-app pairing', 'connectedDevice']) expect(row).toContain(phrase);
  });

  // C4-3: Spotify's branding where its titles show.
  it('C4-3: History and the session receipt carry the Spotify logo and a link back (MB-519), checked by compliance at G5', () => {
    const row = anyRow('MB-519');
    expect(row).toMatch(/^- \[ \] `MB-519` `P2`/);
    for (const phrase of ['History', 'receipt', 'Spotify logo', 'a link back to the track in Spotify', 'Spotify Design Guidelines', 'BE-571', 'MB-487', '`compliance-auditor`', 'G5', "designer's SHIP"]) expect(row).toContain(phrase);
    const item = '- [ ] Every screen that shows a Spotify title (History, the session receipt) carries the Spotify logo once per screen or list header and a link back to the track in Spotify, labelled OPEN SPOTIFY, PLAY ON SPOTIFY or LISTEN ON SPOTIFY (GET SPOTIFY FREE when Spotify is not installed); it shows at most 20 items per content set until Spotify answers, with titles and artwork as Spotify gives them (`MB-519`; Spotify Design Guidelines, fetched 2026-12-23); `compliance-auditor` checks it at G5, before the designer\'s SHIP.';
    for (const rel of [PD, PLAY]) expect(read(rel).split('\n')).toContain(item);
  });

  // REG 4-1: the v2 typed-text send is a fact of the code until the notext lane removes it.
  describe('REG 4-1: the v2 client is compiled into the build and sends the typed text until BE-650 closes', () => {
    const v2Sends = () => /emit\(\s*'emotion_update',\s*\{[^}]*\btextPrompt\b/.test(read(`${MOBILE}src/net/socketClient.ts`));

    it('the marker stands exactly while the v2 socket payload carries the text, and the row is a pointer to the lane', () => {
      expect(stands('BE-650')).toBe(v2Sends());
      const row = anyRow('BE-650');
      expect(row).toMatch(/^- \[ \] `BE-650` `P1` \*\*POINTER:/);
      for (const phrase of ['`test/bp-v2-notext`', '`MB-489`', 'App.tsx:28', 'PebbleApp.tsx:44-45', 'productionServices.ts:52-53', 'socketClient.ts:562', 'biometricHandler.js:1013', ':2001', 'Google Play counts data sent off the device as collected', '`PEBBLE_APP_ENABLED`']) expect(row).toContain(phrase);
    });

    it('the cites the drafts give for the v2 path hold', () => {
      expect(lineSpan(`${MOBILE}App.tsx`, 28)).toContain('<PebbleEntry fallback={<AppFlow />} />');
      expect(lineSpan(`${MOBILE}App.tsx`, 28)).toContain(': <AppFlow />}');
      expect(lineSpan(`${MOBILE}src/app/PebbleApp.tsx`, 44, 45)).toContain('return key === null ? fallback : null;');
      expect(lineSpan(`${MOBILE}src/app/PebbleApp.tsx`, 44, 45)).toContain('if (!built.store) return fallback;');
      expect(lineSpan(`${MOBILE}src/app/productionServices.ts`, 52, 53)).toContain('if (!token) return null;');
      expect(lineSpan(`${MOBILE}src/app/flags.ts`, 5)).toContain('export const PEBBLE_APP_ENABLED = true;');
      expect(lineSpan('backend/app/sockets/biometricHandler.js', 1013)).toContain("const note = '';");
      expect(lineSpan('backend/app/sockets/biometricHandler.js', 2001)).toContain("state.lastTextPrompt  = '';");
      if (v2Sends()) expect(lineSpan(`${MOBILE}src/net/socketClient.ts`, 562)).toContain('textPrompt: finalizePrompt(intent.textPrompt),');
      const free = read(PD).split('\n').find((l) => l.startsWith('| Session free text (`PlaylistSession.contextPrompt`)'));
      for (const phrase of [
        '`mobile/KokonadaHealth/App.tsx:28` mounts the v2 `AppFlow` whether `PEBBLE_APP_ENABLED` is on (as the fallback of `PebbleEntry`) or off (as the whole app)',
        '`src/app/PebbleApp.tsx:44-45` shows the fallback whenever no store is built',
        '`src/app/productionServices.ts:52-53` returns no services without an access token',
        '(`net/socketClient.ts:555-563`, the field at `:562`, up to 500 characters)',
        '`PEBBLE_APP_ENABLED` (`src/app/flags.ts:5`) is `true` at this head, in the tester entry only, and it does not make the v2 send unreachable.',
        '**PENDING CODE FIX BE-650: the v2 typed-text send is removed from the release build (owner ruling 2026-12-22, lane `test/bp-v2-notext`); true only once BE-650 lands.**',
      ]) expect(free).toContain(phrase);
      expect(free).not.toContain('used only while `PEBBLE_APP_ENABLED` is off');
      expect(free).not.toContain('the v2 client is not part of the filed build');
      expect(read(PD)).not.toContain('The v2 client is not part of the filed build');
    });

    it('a gate item in both files: the v2 send is gone and PEBBLE_APP_ENABLED is on in the release build', () => {
      const pdItem = '- [ ] The v2 typed-text send is removed from the release build (`BE-650`), and `PEBBLE_APP_ENABLED` is on in the release build (`mobile/KokonadaHealth/src/app/flags.ts`: `true` at the filing SHA), so the v3 app is what the build mounts (`MB-521`).';
      const playItem = '- [ ] `PEBBLE_APP_ENABLED` is on in the release build (`mobile/KokonadaHealth/src/app/flags.ts`: `true` at the filing SHA, `MB-521`), so the v3 app is what the build mounts; `App.tsx:28` mounts the v2 `AppFlow` either way, which is why the typed-text send must be gone (`BE-650`).';
      expect(read(PD).split('\n')).toContain(pdItem);
      expect(read(PLAY).split('\n')).toContain(playItem);
      const row = anyRow('MB-521');
      expect(row).toMatch(/^- \[ \] `MB-521` `P1`/);
      for (const phrase of ['`PEBBLE_APP_ENABLED`', 'flags.ts:5', 'the tester entry', 'false on main']) expect(row).toContain(phrase);
      // The flag is a constant the file exports.
      expect(read(`${MOBILE}src/app/flags.ts`)).toMatch(/^export const PEBBLE_APP_ENABLED = (?:true|false);/m);
    });
  });

  // REG 4-2: heart-rate learning is declared ahead of the code.
  describe('REG 4-2: Personalization stays declared; the learning is declared ahead, pinned on whether it is wired', () => {
    const dispatchCallers = () => walkJs(APP)
      .filter((f) => !f.endsWith(path.join('services', 'learning', 'rewardDispatch.js')))
      .filter((f) => /\bdispatchReward\s*\(/.test(fs.readFileSync(f, 'utf8')));
    const hrKind = () => /kind:\s*\{\s*type:\s*String,\s*enum:\s*\[[^\]]*'hr'/.test(app('models/LearningRow.js'));
    const wired = () => dispatchCallers().length > 0 || hrKind();
    const AHEAD = 'Declared ahead; not called at this head';
    const ledgerRow = () => read(PD).split('\n').find((l) => l.startsWith('| Learning ledger (`LearningRow`: one row per mood-context facet a moment informs) | **365 days**'));

    it('the marker and the "declared ahead" sentence stand exactly while no caller of dispatchReward and no hr kind exist', () => {
      expect(stands('BE-651')).toBe(!wired());
      const row55 = read(PD).split('\n').find((l) => l.startsWith('| Health & fitness (heart rate and resting heart rate;'));
      for (const l of [row55, ledgerRow(), read(PLAY)]) expect(l.includes(AHEAD)).toBe(!wired());
      // The code facts the sentence rests on.
      expect(app('services/learning/rewardDispatch.js')).toContain('async function dispatchReward(');
      expect(lineSpan('backend/app/services/learning/rewardDispatch.js', 30, 31)).toContain('the reward can come from the heart-rate slope');
      expect(lineSpan('backend/app/models/LearningRow.js', 24)).toContain("enum: ['plan', 'steer', 'answer']");
      expect(lineSpan('backend/app/services/set/params.js', 51)).toContain('HR_ROW_RETENTION_DAYS: 30,');
    });

    it('the heart-rate learning is described as the owner ruled: the body\'s response only, never a skip, 30 days, 90 days for the rest, fromHeart', () => {
      for (const phrase of [
        '**Heart-rate learning (owner rulings of 2026-12-22, round 4 and 4c). Declared ahead; not called at this head:** `dispatchReward` (`backend/app/services/learning/rewardDispatch.js`) has no caller in `backend/app`, and the ledger\'s kinds are `plan`, `steer` and `answer` only (`backend/app/models/LearningRow.js:24`).',
        '**PENDING CODE FIX BE-651 — true only once BE-651 lands:** the learning takes only the body\'s response to a track, never a skip (B1)',
        'a row of kind `hr` holds a derived reward, never a heart-rate value, and is refused past 30 days (`HR_ROW_RETENTION_DAYS`, `backend/app/services/set/params.js:51`, the constant that already sets the 30 days of the `src:\'hr\'` change rows; a retention value, so trigger T5: `regulatory-researcher` and owner (b) at the PR\'s SHA)',
        'every other learning row keeps the 90 days above',
        'a withdrawal of health-data consent erases the `hr` rows (the step `hr-learning`)',
        'the learned screen marks each facet a heart rate informed (`fromHeart`, **PENDING COPY FIX MB-520**: the words of its note are the owner\'s, class (c); true only once MB-520 lands)',
        'and the `hr` rows will not (see the heart-rate learning sentence above)',
      ]) expect(ledgerRow()).toContain(phrase);
      expect(stands('MB-520')).toBe(!/fromHeart/.test(read(`${MOBILE}src/net/wire.ts`)));
    });

    it('the inventory rows, the data safety answers and the Play declaration say the same', () => {
      const pd = read(PD);
      const store = read(PLAY);
      expect(pd.split('\n').find((l) => l.startsWith('| Health & fitness (heart rate'))).toContain('see the learning jobs row in **Retention**). **Declared ahead; not called at this head:** `dispatchReward` has no caller in `backend/app`, so no reward is derived from a heart rate yet (**PENDING CODE FIX BE-651**, the heart-rate learning wire of track 3, with track 4\'s withdrawal step; owner ruling 2026-12-22); once it lands the learning takes only the body\'s response to a track, never a skip.');
      expect(pd).toContain('(`backend/app/services/learning/rewardDispatch.js:30-31`, owner ruling 2026-12-22), declared ahead of the code: `dispatchReward` has no caller at this head (**PENDING CODE FIX BE-651**)');
      expect(pd).toContain('so Product Personalization is added to App Functionality (owner ruling 2026-12-22); it is declared ahead of the code (**PENDING CODE FIX BE-651**).');
      expect(pd.split('\n').find((l) => l.startsWith('| Learning jobs waiting to be written'))).toContain('At this head nothing queues such a job: `dispatchReward` has no caller (**PENDING CODE FIX BE-651**); the row describes the lane once it is wired. After a play the app can learn from');
      expect(store).toContain('Declared ahead; not called at this head: `dispatchReward` has no caller (**PENDING CODE FIX BE-651**), and once it lands the learning takes only the body\'s response to a track, never a skip (see the learning ledger row of `docs/PRIVACY_DECLARATIONS.md`).');
      expect(store.split('\n').find((l) => l.startsWith('| `READ_HEART_RATE` |'))).toContain('Declared ahead (**PENDING CODE FIX BE-651**).');
      expect(store.split('\n').find((l) => l.startsWith('| Data type (health) |'))).toContain('(the learning reward can be derived from the heart-rate slope, and is declared ahead of the code: **PENDING CODE FIX BE-651**; see the common purpose statement in section 1)');
      // Both files still declare Personalization (the owner kept it).
      expect(pd).toContain('Purposes: App functionality and Personalization (owner ruling 2026-12-22');
      expect(store).toContain('with the purposes **App functionality** and **Personalization**');
    });

    it('MB-467 item (2) claims no learning the code does not do yet, and the pointer rows exist', () => {
      const mb = anyRow('MB-467');
      expect(mb).not.toContain('which is false: the reward can derive');
      expect(mb).toContain('`learned.rowsNote` (`strings.ts:369`) says Kokonada does not learn from heart rate: that is true of the code at this head (`dispatchReward` has no caller, `BE-651`) and false from the day heart-rate learning is on in v3 (owner ruling 2026-12-22, round 4), so the copy changes in the same release as `BE-651`, not before');
      const be651 = anyRow('BE-651');
      expect(be651).toMatch(/^- \[ \] `BE-651` `P1` \*\*POINTER:/);
      for (const phrase of ['`feat/bp-t3-set-learning`', '`BE-583`', '`BE-587`', 'B1', 'never a skip', 'refused past 30 days', '`HR_ROW_RETENTION_DAYS`', 'T5', 'owner (b)', '`fromHeart`', '`dispatchReward` has no caller']) expect(be651).toContain(phrase);
      const mb520 = anyRow('MB-520');
      expect(mb520).toMatch(/^- \[ \] `MB-520` `P2` \*\*POINTER:/);
      for (const phrase of ['`MB-496`', '`feat/bp-t3-set-learning`', '`fromHeart`', 'owner (c)']) expect(mb520).toContain(phrase);
    });
  });

  // REG 4-3: MB-467's list is wider.
  it('REG 4-3: MB-467 names the strings of the second review, with their lines, and moves the consent version with BE-566', () => {
    const strings = read(`${MOBILE}src/i18n/v3/strings.ts`).split('\n');
    const account = read(`${MOBILE}src/i18n/v3/strings.account.ts`).split('\n');
    for (const [n, key] of [[329, 'consent.s.why.body'], [366, 'learned.intro'], [346, 'wd.body']]) expect(strings[n - 1]).toContain(`'${key}'`);
    for (const [n, key] of [[296, 'doc.s.why.body'], [139, 'vault.k.moments'], [140, 'vault.k.momentsFor'], [294, 'doc.s.long.body']]) expect(account[n - 1]).toContain(`'${key}'`);
    // What each string says today (the claim the row makes about it).
    expect(strings[328]).not.toMatch(/personali[sz]/i);
    expect(account[295]).not.toMatch(/personali[sz]/i);
    expect(strings[365]).toContain('Kokonada learns only from what you did yourself');
    expect(account[138]).toContain('Moments and sessions');
    expect(account[139]).toContain('Until deleted');
    expect(account[293]).toContain('After you disconnect Spotify, what came from Spotify is deleted within 5 days.');
    expect(strings[345]).toContain('Moments that had heart rate stay in the archive with their time, without the title and activity.');
    const row = anyRow('MB-467');
    for (const phrase of [
      '`consent.s.why.body` (`strings.ts:329`)', '`doc.s.why.body` (`strings.account.ts:296`)', '`learned.intro` (`strings.ts:366`)',
      '`vault.k.moments` and `vault.k.momentsFor` (`strings.account.ts:139-140`)',
      '`doc.s.long.body` (`strings.account.ts:294`), whose Spotify sentence "within 5 days" is wrong twice',
      '`wd.body` (`strings.ts:346`) says "without the title and activity" while the activity chips the user chose are kept',
      'changing `consent.s.why.body` moves `CONSENT_SCREEN_VERSION` and `CURRENT_CONSENT_VERSION` together, bundled with `BE-566` (owner ruling 2026-12-22, round 4, item 3)',
    ]) expect(row).toContain(phrase);
    expect(row.split('\n').find((l) => l.startsWith('  - where:'))).toMatch(/^ {2}- where: `mobile\/KokonadaHealth\/src\/i18n\/v3\/strings\.ts:325,329,331,333,346,354,366,367,368,369,443,460` · `mobile\/KokonadaHealth\/src\/i18n\/v3\/strings\.account\.ts:142,150,151,153,192,194,294,308` · `mobile\/KokonadaHealth\/src\/i18n\/v3\/strings\.account\.ts:139,140,296`/);
  });

  // REG 4-4 and 4-5: backups, snapshots and logs.
  describe('REG 4-4 and 4-5: backups, snapshots and logs are unrecorded, marked, and owed by the owner', () => {
    it('each residual sentence carries the open-item comment', () => {
      const pd = read(PD);
      const health = pd.split('\n').find((l) => l.includes('Deleting the account erases it'));
      expect(health).toContain(`application logs and any database backups follow their own retention. ${C_BACKUPS}`);
      const del = pd.split('\n').find((l) => l.includes('Users can request data deletion'));
      expect(del).toContain(`Application logs, database backups and snapshots are not erased by this request and follow their own retention, which is unrecorded (see **Retention**). ${C_BACKUPS} A deletion URL will be provided`);
      const bullet = pd.split('\n').find((l) => l.includes('`withdrawn` row'));
      expect(bullet.endsWith(`The retention of logs, backups and snapshots is unrecorded (see **Retention**). ${C_BACKUPS}`)).toBe(true);
      expect(bullet).toContain('The `[consent-withdrawal]` line names the user ID today; **PENDING CODE FIX BE-652**: it will name a keyed pseudonym of the user ID (owner ruling 2026-12-22); true only once BE-652 lands.');
    });

    it('a Retention row lists the three periods as owner facts, and names the rows that read them', () => {
      const row = retentionRowsOf(read(PD)).find((l) => l.startsWith('| Application logs, database backups and snapshots (Atlas, Railway) |'));
      expect(row).toBeTruthy();
      for (const phrase of ['⟨OWNER FACT: the Railway log retention period⟩', '⟨OWNER FACT: the Atlas backup retention period⟩', '⟨OWNER FACT: the Railway volume snapshot retention period⟩', '`DAN-174`', '`DAN-175`', '`DAN-176`', '**PENDING CODE FIX BE-652**', 'no store answer may say how long a deleted user\'s data survives in them', "Washington Attorney General's My Health My Data FAQ"]) expect(row).toContain(phrase);
      expect(row).not.toMatch(/\b(?:erases?|removes?|deletes?|deleted|removed|erased)\s+(?:all|everything)\b|every trace|permanent|nothing is kept|anonymi[sz]/i);
      const item = '- [ ] Backup, snapshot and log retention periods are read in the provider portals and published in the Retention row that lists them (`DAN-174`, `DAN-175`, `DAN-176`).';
      expect(read(PD).split('\n')).toContain(item);
      expect(read(PLAY).split('\n')).toContain(item);
    });

    it('the withdrawal log: BE-652 stands while the line names the raw user id, and its row is the pointer to track 4', () => {
      const raw = /\[consent-withdrawal\] user=\$\{userId\}/.test(app('services/privacy/consent.js'));
      expect(stands('BE-652')).toBe(raw);
      const row = anyRow('BE-652');
      expect(row).toMatch(/^- \[ \] `BE-652` `P2`/);
      for (const phrase of ['`backend/app/services/privacy/consent.js:262-272`', '`feat/bp-t4-offers-privacy`', '`BE-598`', 'owner ruling 2026-12-22', 'keyed pseudonym', '24-hex']) expect(row).toContain(phrase);
    });

    it('the three owner rows are open, each a portal read with the period to publish', () => {
      for (const [id, phrases] of [
        ['DAN-174', ['Atlas', 'backup', 'Pause & Guide', 'DONE']],
        ['DAN-175', ['Railway', 'log retention', 'Pause & Guide', 'DONE']],
        ['DAN-176', ['Railway', 'volume', 'snapshot', 'Pause & Guide', 'DONE']],
      ]) {
        const row = anyRow(id);
        expect(row).toMatch(new RegExp(`^- \\[ \\] \`${id}\` \`P1\``));
        for (const phrase of phrases) expect(row).toContain(phrase);
      }
    });
  });

  // BE-600: the session row and the withdrawal paragraph.
  it('BE-600: the session row and the withdrawal paragraph say the whole moodKey goes and the hr learning rows go, each with its marker', () => {
    const pd = read(PD);
    const session = pd.split('\n').find((l) => l.startsWith('| The session itself (`PlaylistSession`'));
    expect(session).toContain('(the whole key goes, the mark `bio:` too, once BE-567 lands; until then the key keeps the mark, saying the session was Live: see the marker below)');
    expect(session).not.toContain('the key keeps only the mark `bio:`, saying the session was Live, until BE-567 lands');
    expect(session).toContain('A withdrawal also erases the learning ledger\'s `hr` rows, which are not on the session (the step `hr-learning`; **PENDING CODE FIX BE-651**, see the learning ledger row).');
    const bullet = pd.split('\n').find((l) => l.includes('`withdrawn` row'));
    for (const phrase of [
      'the mark that a session was Live (the whole `moodKey` goes with BE-567; until it lands the key keeps the mark)',
      'the rest of the learning ledger (`LearningRow`: the rows from taps, answers and steers, which hold no heart rate), which keeps its own clock',
      "A withdrawal also erases the learning ledger's `hr` rows (the step `hr-learning`; **PENDING CODE FIX BE-651**: true only once BE-651 lands).",
    ]) expect(bullet).toContain(phrase);
    expect(bullet).not.toContain('the mark that a session was Live (until BE-567 lands)');
    expect(retentionRowsOf(pd).find((l) => l.startsWith('| Change rows of a moment')))
      .toContain('the `LearningRow` rows from taps, answers and steers stay, because they hold no heart rate (its `hr` rows go: **PENDING CODE FIX BE-651**)');
    // The code facts: today a withdrawal keeps the mark and has no hr-learning step, so both markers stand.
    expect(require('../app/services/privacy/sessionHealthPolicy').HEART_SESSION_SET.moodKey === 'bio:').toBe(stands('BE-567'));
    expect(/hr-learning/.test(app('services/privacy/consent.js'))).toBe(!stands('BE-651'));
    const row = anyRow('BE-600');
    expect(row).toMatch(/^- \[x\] `BE-600` `P1` \*\*FIXED 2026-12-23/);
    for (const phrase of ['the session row', 'the withdrawal paragraph', '`hr-learning`', '`moodKey`', 'PENDING CODE FIX BE-567', 'PENDING CODE FIX BE-651']) expect(row).toContain(phrase);
  });

  // The IDs of this round, and the header.
  it('IDs: this round\'s rows are in its ranges, and the next free IDs sit above them', () => {
    const header = tasks().split('\n').find((l) => l.startsWith('**Next free IDs:**'));
    const next = (prefix) => Number(header.match(new RegExp(`\`${prefix}-(\\d+)\``))[1]);
    expect(next('BE')).toBeGreaterThanOrEqual(660);
    expect(next('MB')).toBeGreaterThanOrEqual(529);
    expect(next('DAN')).toBeGreaterThanOrEqual(177);
    expect(header).toContain('`BE-650`–`654`, `MB-519`–`523`, `DAN-173`–`176` and the copy of `BE-600` are the declarations branch\'s (`test/bp-declarations`, rounds 5, 6 and 7;');
    const lines = tasks().split('\n');
    const mine = [];
    lines.forEach((l, i) => {
      const m = l.match(/^- \[[ x]\] `((?:BE|MB|DAN)-\d+)`/);
      if (!m) return;
      let block = l;
      for (let j = i + 1; j < lines.length && lines[j].startsWith('  - '); j += 1) block += `\n${lines[j]}`;
      if (block.includes('added: 2026-12-23')) mine.push(m[1]);
    });
    expect(mine.sort()).toEqual(['BE-650', 'BE-651', 'BE-652', 'BE-653', 'BE-654', 'DAN-173', 'DAN-174', 'DAN-175', 'DAN-176', 'MB-519', 'MB-520', 'MB-521', 'MB-522', 'MB-523']);
    for (const id of mine) {
      const row = anyRow(id);
      expect(row).toContain('`#build-plan`');
      expect(row).toMatch(/ · added: 2026-12-23/);
    }
  });
});

// Round 6 (the regulatory delta at a6a738c: N5-1 to N5-7). The same rule as round 5: each statement stands exactly while
// the code fact under it does.
describe('round 6: the v2 sentence in TASKS, the raw-id log lines, the aggregates, the video, the BE-600 tense', () => {
  const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
  const PD = 'docs/PRIVACY_DECLARATIONS.md';
  const PLAY = 'docs/store/play-health-connect-declaration.md';
  const tasks = () => read('TASKS.md');
  const anyRow = (id) => {
    const lines = tasks().split('\n');
    const i = lines.findIndex((l) => l.startsWith(`- [ ] \`${id}\``) || l.startsWith(`- [x] \`${id}\``));
    if (i < 0) return null;
    const out = [lines[i]];
    for (let j = i + 1; j < lines.length && lines[j].startsWith('  - '); j += 1) out.push(lines[j]);
    return out.join('\n');
  };
  const MARKER = /PENDING (?:CODE|COPY) FIX\s+`?\*{0,2}((?:BE|MB)-\d+)/g;
  const stands = (id) => [PD, PLAY].some((rel) => [...read(rel).matchAll(MARKER)].some((m) => m[1] === id));
  const walkJs = (dir) => fs.readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walkJs(path.join(dir, e.name)) : [path.join(dir, e.name)]))
    .filter((f) => f.endsWith('.js'));
  const retentionRowsOf = (markdown) => section(markdown, 'Retention').split('\n').filter((l) => l.startsWith('|'));
  const logsRow = () => retentionRowsOf(read(PD)).find((l) => l.startsWith('| Application logs, database backups and snapshots (Atlas, Railway) |'));

  // N5-1: TASKS says what the code does about the v2 client.
  it('N5-1: no TASKS row says the v2 client is not part of the filed build; MB-467 item (4) says what BE-650 does', () => {
    expect(tasks()).not.toContain('is not part of the filed build');
    const mb = anyRow('MB-467');
    expect(mb).toContain('is compiled into the build as its sign-in fallback and is removed from the release build by BE-650 (owner ruling 2026-12-22); until BE-650 lands, "only on the phone" holds for v3 screens only');
  });

  // N5-2: the raw user id in log lines, as the code has them.
  describe('N5-2: several log lines name the raw user id beside health activity', () => {
    // A log line that interpolates a user id: `user=${…}` or `for user ${…}`, and not through the pseudonym helper.
    const RAW = /\buser(?:Id)?=\$\{(?!userLogId\()|\bfor user \$\{/;
    const rawSites = () => {
      const by = {};
      for (const f of walkJs(APP)) {
        const n = fs.readFileSync(f, 'utf8').split('\n').filter((l) => RAW.test(l)).length;
        if (n > 0) by[path.basename(f)] = n;
      }
      return by;
    };
    const OTHER = { 'consentController.js': 1, 'integrationsController.js': 4, 'sessionHealthSweep.js': 1, 'biometricHandler.js': 5, 'biometricAudit.js': 1, 'youtubeRetention.worker.js': 2 };

    it('the sites are exactly the ones the declarations and BE-653 name, and the statement stands while any remains', () => {
      const { 'consent.js': consent, ...others } = rawSites();
      // consent.js is BE-652's own line; every other site is BE-653's.
      expect(consent === undefined).toBe(!stands('BE-652'));
      expect(others).toEqual(Object.keys(others).length ? OTHER : {});
      expect(stands('BE-653')).toBe(Object.keys(others).length > 0);
      const row = logsRow();
      expect(row.includes('Several other log lines also name the raw user ID beside health activity')).toBe(Object.keys(others).length > 0);
      for (const file of Object.keys(OTHER)) expect(row).toContain(`${file}\``);
      for (const phrase of [
        '(**PENDING CODE FIX BE-653**: a keyed pseudonym instead)',
        'the `[consent-withdrawal]` live-socket purge failure (`consentController.js`)',
        '`[biometric-access]` (`utils/biometricAudit.js`)',
        'the `[healthBatch]` lines and the Garmin backfill line (`integrationsController.js`)',
        'the `[sessionHealth]` sweep failure (`sessionHealthSweep.js`)',
        'the `[gen]` request and playlist lines and the two compensating-erasure lines (`biometricHandler.js`)',
        '`[hydrateLibrary]` in `integrationsController.js`, `[youtubeRetention]` in `workers/youtubeRetention.worker.js`',
        'A log therefore holds a user and a health event together for as long as it is kept, and the period `DAN-175` records is published against this list.',
      ]) expect(row).toContain(phrase);
    });

    it('the sites hold the lines the row BE-653 cites, and the row says what track 4 covers', () => {
      const line = (rel, n) => fs.readFileSync(path.join(APP, rel), 'utf8').split('\n')[n - 1];
      for (const [rel, n] of [
        ['controllers/integrationsController.js', 542], ['controllers/integrationsController.js', 693], ['controllers/integrationsController.js', 744], ['controllers/integrationsController.js', 936],
        ['utils/biometricAudit.js', 23], ['sockets/biometricHandler.js', 354], ['sockets/biometricHandler.js', 356], ['sockets/biometricHandler.js', 1735],
        ['sockets/biometricHandler.js', 1760], ['sockets/biometricHandler.js', 2017], ['controllers/consentController.js', 28], ['services/privacy/sessionHealthSweep.js', 80],
        ['workers/youtubeRetention.worker.js', 95], ['workers/youtubeRetention.worker.js', 99],
      ]) expect(line(rel, n)).toMatch(RAW);
      const row = anyRow('BE-653');
      expect(row).toMatch(/^- \[ \] `BE-653` `P2`/);
      for (const phrase of ['integrationsController.js:542,693,744,936`', 'biometricAudit.js:23`', 'biometricHandler.js:354,356,1735,1760,2017`', 'consentController.js:28`', 'sessionHealthSweep.js:80`', 'youtubeRetention.worker.js:95,99`', '`BE-598`', '`feat/bp-t4-offers-privacy`', '`userLogId`', '`DAN-175`', 'a test greps `backend/app`']) expect(row).toContain(phrase);
      expect(anyRow('DAN-175')).toContain('read against the list of `BE-653`');
    });
  });

  // N5-3: the two learned aggregates.
  it('N5-3: RewardEvent and PersonalWeights say the aggregate can be heart-rate-derived once BE-651 lands, with no absolute cap, and the 30 days is the hr rows only', () => {
    const rows = retentionRowsOf(read(PD));
    const reward = rows.find((l) => l.includes('(`RewardEvent`)'));
    const weights = rows.find((l) => l.includes('(`PersonalWeights`)'));
    const COMMON = [
      '**Declared ahead** (**PENDING CODE FIX BE-651**): once BE-651 lands,',
      'it then stays, with no absolute cap, for as long as its context stays in use, because every use renews the 90 days (`BE-573`\'s sliding window, a retention value: T5, owner (b))',
      'the 30 days of the heart-rate learning applies to the kind `hr` rows of the learning ledger only, not to this row (`BE-654`).',
      '<!-- NEEDS VERIFICATION: counsel (BE-565): whether an aggregate that a heart rate shaped, kept with no absolute cap, is health data, and whether a cap is needed. -->',
    ];
    for (const phrase of COMMON) { expect(reward).toContain(phrase); expect(weights).toContain(phrase); }
    expect(reward).toContain('once BE-651 lands, this aggregate (`rewardSum`, `count`) can be heart-rate-derived, because the reward that feeds it can come from the heart-rate slope;');
    expect(weights).toContain('once BE-651 lands, the coefficient step (`weightStep`) that the same reward drives can be heart-rate-derived;');
    // The wording flips with the wire: it says "once BE-651 lands" only while the marker stands.
    expect(stands('BE-651')).toBe(true);
    // The code facts: a sliding window only (a TTL on updatedAt, and no createdAt clock), a closed payload carrying weightStep.
    for (const model of ['RewardEvent', 'PersonalWeights']) {
      const src = fs.readFileSync(path.join(APP, `models/${model}.js`), 'utf8');
      expect(src).toMatch(/Schema\.index\(\{ updatedAt: 1 \}, \{ expireAfterSeconds/);
      expect(src).not.toMatch(/Schema\.index\(\{ createdAt/);
    }
    expect(require('../app/services/learning/rewardDispatch').REWARD_JOB_KEYS).toContain('weightStep');
    const row = anyRow('BE-654');
    expect(row).toMatch(/^- \[ \] `BE-654` `P2`/);
    for (const phrase of ['`RewardEvent`', '`PersonalWeights`', 'no absolute cap', '`BE-573`', '`BE-651`', '`BE-565`', 'kind `hr`', 'counsel']) expect(row).toContain(phrase);
  });

  // N5-4: the video of the foreground service declaration.
  it('N5-4: the video starts the pairing from a screen inside the app and shows the in-app result, and compliance confirms it at G5', () => {
    const item = read(PLAY).split('\n').find((l) => l.startsWith('- [ ] **Demo video for the foreground service declaration.**'));
    for (const phrase of [
      'the video starts the pairing from a screen inside the app and shows the in-app result, not system settings',
      '`compliance-auditor` confirms the video against that wording at G5',
    ]) expect(item).toContain(phrase);
    const row = anyRow('DAN-173');
    for (const phrase of ['starts the pairing from a screen inside the app', 'in-app result', '`compliance-auditor`', '13392821', '"not system settings"', 'G5']) expect(row).toContain(phrase);
  });

  // N5-5: the backups comment carries the fetched source.
  it('N5-5: every backups comment carries the Washington FAQ as fetched, and the part still unretrieved', () => {
    const FETCHED = 'atg.wa.gov FAQ 7, fetched 2026-12-23: deletion covers archived or backup systems; RCW 19.373.040\'s delay allowance for backups: UNRETRIEVED';
    const pd = read(PD);
    expect((pd.match(new RegExp(FETCHED.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length).toBe(4);
    expect(pd).not.toContain('not re-fetched here');
    expect(read(PLAY)).not.toContain('not re-fetched here');
  });

  // N5-6: the BE-600 row speaks in the future of the code it depends on.
  it('N5-6: BE-600 says "once BE-567 lands"; the BE-651 pointer names the integration order', () => {
    const row = anyRow('BE-600');
    expect(row).toContain('Once BE-567 lands, a heart-rate session\'s `moodKey` goes on withdrawal, and once BE-651 lands the learning ledger\'s kind `\'hr\'` rows go too (`hr-learning`).');
    expect(row).not.toContain('Since BE-567 a heart-rate session');
    expect(anyRow('BE-651')).toContain('Integration order: track 4\'s `hr-learning` step lands together with, or before, track 3\'s wire.');
  });

  // N5-7: one consent version bump.
  it('N5-7: BE-566 names the one bump, bundled with the MB-467 strings', () => {
    expect(anyRow('BE-566')).toContain('one bump, bundled with the MB-467 strings (owner ruling 2026-12-22, round 4, item 3)');
  });
});

// Round 7 (compliance at ce572b4: C6-1 to C6-5, the push token, Personalization). Each statement stands exactly while the
// code or the source it rests on does.
describe('round 7: Spotify guidelines, the shot list, the approved use case, the v2 screens, the push token', () => {
  const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
  const PD = 'docs/PRIVACY_DECLARATIONS.md';
  const PLAY = 'docs/store/play-health-connect-declaration.md';
  const app = (rel) => fs.readFileSync(path.join(APP, rel), 'utf8');
  const tasks = () => read('TASKS.md');
  const anyRow = (id) => {
    const lines = tasks().split('\n');
    const i = lines.findIndex((l) => l.startsWith(`- [ ] \`${id}\``) || l.startsWith(`- [x] \`${id}\``));
    if (i < 0) return null;
    const out = [lines[i]];
    for (let j = i + 1; j < lines.length && lines[j].startsWith('  - '); j += 1) out.push(lines[j]);
    return out.join('\n');
  };
  const MARKER = /PENDING (?:CODE|COPY) FIX\s+`?\*{0,2}((?:BE|MB)-\d+)/g;
  const markerIds = () => new Set([PD, PLAY].flatMap((rel) => [...read(rel).matchAll(MARKER)].map((m) => m[1])));

  // C6-1: the Spotify Design Guidelines, as fetched.
  it('C6-1: MB-519 carries the guidelines\' link labels, logo rules, metadata and artwork rules, and the 20-item cap is a question to Spotify', () => {
    const row = anyRow('MB-519');
    for (const phrase of [
      'developer.spotify.com/documentation/design, fetched 2026-12-23',
      'OPEN SPOTIFY, PLAY ON SPOTIFY or LISTEN ON SPOTIFY when Spotify is installed, and GET SPOTIFY FREE when it is not',
      'the full logo (icon plus wordmark), the icon alone only where space is too limited',
      'at least 70px for the logo and 21px for the icon',
      'green only on black or white',
      'a clear zone of half the icon\'s height',
      'never over artwork',
      'one logo per screen or list header is enough, one on every row is not required',
      'titles exactly as Spotify gives them and legible, truncated only if the full text can be viewed',
      'artwork unaltered, uncropped, with nothing over it and corners of 4px or 8px',
      'at most 20 items per content set plus an open-in-Spotify link',
      'A moment lists up to 50 tracks (`MomentTracks.js:22`), and whether the 20-item cap applies to a receipt is UNVERIFIED: show at most 20 until Spotify answers (the question is in the written ask, `DAN-167`)',
    ]) expect(row).toContain(phrase);
    expect(row).not.toContain('every screen that draws a Spotify title draws the Spotify logo and a link to the track in Spotify (an emulator');
    expect(row).toContain('shows at most 20 items per content set');
    // The 50 the row speaks of is the model's own cap.
    expect(read('backend/app/models/MomentTracks.js').split('\n')[21]).toContain('v.length <= 50');
    const ask = anyRow('DAN-167');
    expect(ask).toContain('whether the Design Guidelines\' 20-item cap per content set applies to the session receipt, which lists up to 50 tracks (`MB-519`)');
    expect(ask).toContain('on the 20-item cap');
    // The checklist sentence no longer says every title carries the logo.
    for (const rel of [PD, PLAY]) {
      expect(read(rel)).not.toContain('Every Spotify title that History or the session receipt shows carries the Spotify logo');
      expect(read(rel)).toContain('carries the Spotify logo once per screen or list header and a link back to the track in Spotify, labelled OPEN SPOTIFY, PLAY ON SPOTIFY or LISTEN ON SPOTIFY (GET SPOTIFY FREE when Spotify is not installed); it shows at most 20 items per content set until Spotify answers');
    }
  });

  // C6-2: the shot list, on the code the picker is called from.
  it('C6-2: DAN-173 is a shot list of five, and the picker is the CompanionDeviceManager API called from the app', () => {
    const row = anyRow('DAN-173');
    for (const phrase of [
      '(1) the app\'s own screen before pairing: no strap paired, an in-app pair button, and no Android or Bluetooth Settings at any point',
      '(2) the tap, then the system companion-device picker over the app, and the strap chosen; any BLUETOOTH_CONNECT prompt appears in that flow',
      '(3) the return to the app with the strap shown as connected and a live heart-rate value',
      '(4) a set started, the foreground notification shown, the app backgrounded or the screen locked with data still flowing, then the set stopped and the service ended',
      '(5) a release build on a real device with a real strap, the Android version visible, and captions',
      'The Console task text says the picker is the CompanionDeviceManager API called from the app (`StrapModule.kt:28`, `:65-73`)',
      'Play\'s acceptance of the picker as in-app pairing is likely but UNVERIFIED',
    ]) expect(row).toContain(phrase);
    expect(row).not.toContain('shows pairing a strap in the system\'s companion-device picker and the notification of a playing set');
    const kt = read('mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/strap/StrapModule.kt').split('\n');
    expect(kt[27]).toContain('the CompanionDeviceManager picker, filtered on the Heart');
    expect(kt[64]).toContain('fun associate(promise: Promise)');
    expect(kt.slice(64, 73).join('\n')).toContain('val request = AssociationRequest.Builder()');
    expect(kt.slice(64, 73).join('\n')).toContain('.addDeviceFilter(filter)');
    // The Console item names the five shots by pointing to the row.
    const item = read(PLAY).split('\n').find((l) => l.startsWith('- [ ] **Demo video for the foreground service declaration.**'));
    expect(item).toContain('The five shots, in order, are in `DAN-173`\'s done-when');
  });

  // C6-3: the approved use case.
  it('C6-3: the Play declaration asks for an approved use case, recommends one, and the owner confirms the option text', () => {
    const play = read(PLAY);
    for (const phrase of [
      '**Approved use case.**',
      'Play Console Help 12991134',
      '"strictly limited to apps providing clear user benefit within specific, approved use cases"',
      'Fitness, wellness and coaching; Rewards; Corporate wellness; Medical care; Human-subjects research; Health-integrated games',
      'Approved use case: **Fitness, wellness and coaching** (owner ruling 2026-12-23)',
      'heart rate is a user-facing wellness feature',
      'no other use case is claimed',
      'The owner confirms the option\'s exact text in the Console',
    ]) expect(play).toContain(phrase);
    // It sits in section 1, before the background-read section.
    expect(play.indexOf('**Approved use case.**')).toBeGreaterThan(play.indexOf('## 1. Health Connect data types read'));
    expect(play.indexOf('**Approved use case.**')).toBeLessThan(play.indexOf('## 2. Special permission'));
    // The placeholder is not a checklist line (the grep token is for the filing gate), and the gate item greps it.
    for (const l of play.split('\n').filter((x) => x.startsWith('- [ ]'))) expect(l).not.toContain('⟨OWNER DECISION: use case⟩');
    expect(play).not.toContain('⟨OWNER DECISION: use case⟩');
    const row = anyRow('MB-522');
    expect(row).toMatch(/^- \[ \] `MB-522` `P1`/);
    for (const phrase of ['approved use case', '12991134', 'Fitness, wellness and coaching', '`compliance-auditor`', 'G5']) expect(row).toContain(phrase);
    expect(row).not.toContain('⟨OWNER DECISION: use case⟩');
  });

  // C6-4: the v2 screens that stay reachable.
  it('C6-4: G5 lists the v2 screens still reachable in the release build and pre-clears their marks until cutover', () => {
    const row = anyRow('MB-523');
    expect(row).toMatch(/^- \[ \] `MB-523` `P2`/);
    for (const phrase of [
      'G5',
      'v2 screens',
      'sign-in fallback',
      'pre-cleared',
      'until the cutover',
      '`BE-650`',
      '`mobile/KokonadaHealth/App.tsx:28`',
      '`compliance-auditor`',
    ]) expect(row).toContain(phrase);
    // The fact it rests on: App.tsx:28 mounts the v2 flow, and the fallback shows whenever no store is built.
    expect(read('mobile/KokonadaHealth/App.tsx').split('\n')[27]).toContain('AppFlow');
    expect(read('mobile/KokonadaHealth/src/app/PebbleApp.tsx').split('\n').slice(43, 46).join('\n')).toContain('fallback');
    const item = '- [ ] G5\'s scope lists every v2 screen still reachable in the release build (the sign-in fallback, `BE-650`), and their marks are pre-cleared until the cutover (`MB-523`).';
    for (const rel of [PD, PLAY]) expect(read(rel).split('\n')).toContain(item);
  });

  // C6-5: BE-650 closes on a capture, not on the pin alone.
  it('C6-5: BE-650 closes on the regex pin and on an emulator capture of the release build\'s socket frames on the v2 path', () => {
    const row = anyRow('BE-650');
    for (const phrase of [
      'finds no `textPrompt` in the `emotion_update` payload of the v2 socket client',
      'a capture of the release build\'s socket frames on the v2 path, taken on an emulator (its manifest names the AVD, its API level and its GPU renderer), shows no `textPrompt` in any `emotion_update` frame and is attached to the PR',
    ]) expect(row).toContain(phrase);
    // The marker still stands exactly while the v2 client sends the text.
    expect(markerIds().has('BE-650')).toBe(/textPrompt/.test(read('mobile/KokonadaHealth/src/net/socketClient.ts').split('\n').slice(555, 570).join('\n')));
  });

  // The push token.
  it('the push token is prose only: no Console item, no "messaging", and the ephemeral setting does not apply', () => {
    for (const rel of [PD, PLAY]) {
      const text = read(rel);
      expect(text).not.toContain('App functionality — messaging');
      expect(text).not.toContain('a push token (**collected, processed ephemerally**');
      expect(text).not.toContain('declared as **collected and processed ephemerally**');
      expect(text).not.toMatch(/Messaging/);
    }
    const inventory = read(PD).split('\n').find((l) => l.startsWith('| Push tokens |'));
    expect(inventory).toContain('The Data safety form carries no separate answer for it (owner ruling 2026-12-22, round 7): a push token is prose only, its Console home is Device or other IDs, already declared for the installation ID, and the ephemeral setting does not apply.');
    expect(inventory).not.toContain('still declares a push token as collected');
    const ids = read(PD).split('\n').find((l) => l.startsWith('  - Device or other IDs →'));
    expect(ids).toContain('A push token is prose only and adds no Console item (its Console home is Device or other IDs, already declared above for the installation ID; the ephemeral setting does not apply)');
    const store = read(PLAY).split('\n').find((l) => l.startsWith('| Other data types collected |'));
    expect(store).toContain('A push token adds no item and no answer (prose only:');
    // The code facts it rests on are unchanged: the server stores none, and the app sends none.
    expect(app('controllers/authController.js').split('\n')[102]).toContain('R-31: no push token is stored (no FCM); a device token in the body is ignored.');
    expect(fs.existsSync(path.join(__dirname, 'auth.noPushTokens.test.js'))).toBe(true);
  });

  // Personalization is never filed ahead of its code.
  it('Personalization: if BE-651 is not in the filing SHA it comes out of every Console answer and the common purpose statement', () => {
    const line = '- [ ] If `BE-651` is not in the filing SHA, remove Personalization from every Console answer and from the common purpose statement; never file it ahead (owner ruling 2026-12-23: Personalization goes into the first filing only if `BE-651` is in the filing SHA).';
    expect(read(PLAY).split('\n')).toContain(line);
    expect(read(PLAY).indexOf(line)).toBeGreaterThan(read(PLAY).indexOf('## 6. Pre-submission gate'));
    // The two places the line names do carry Personalization today (so the line has something to remove).
    expect(read(PLAY)).toContain('| Purposes | App functionality; Personalization. **Not** advertising, **not** tracking. |');
    expect(read(PLAY)).toMatch(/\*\*Common purpose statement \(reuse verbatim\)\.\*\*[^\n]*personalization/i);
    expect(anyRow('BE-651')).toMatch(/^- \[ \] `BE-651`/);
  });
});

// Round 8: the owner's answers of 2026-12-23 are written in as decisions; his (c) approval at a SHA is separate, so all stays DRAFT.
describe('round 8: the owner rulings of 2026-12-23', () => {
  const read = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
  const PLAY = 'docs/store/play-health-connect-declaration.md';
  const anyRow = (id) => {
    const lines = read('TASKS.md').split('\n');
    const i = lines.findIndex((l) => l.startsWith(`- [ ] \`${id}\``) || l.startsWith(`- [x] \`${id}\``));
    if (i < 0) return null;
    const out = [lines[i]];
    for (let j = i + 1; j < lines.length && lines[j].startsWith('  - '); j += 1) out.push(lines[j]);
    return out.join('\n');
  };

  it('1: the approved use case is Fitness, wellness and coaching (owner ruling 2026-12-23); the option text is still the owner\'s to confirm', () => {
    const play = read(PLAY);
    expect(play).toContain('Approved use case: **Fitness, wellness and coaching** (owner ruling 2026-12-23). Justification: heart rate is a user-facing wellness feature');
    expect(play).toContain('The owner confirms the option\'s exact text in the Console (`MB-522`).');
    expect(play).not.toContain('⟨OWNER DECISION: use case⟩');
    expect(play).not.toContain('recommendation: Fitness');
    const row = anyRow('MB-522');
    expect(row).toContain('The owner decided on 2026-12-23 (owner ruling 2026-12-23): Fitness, wellness and coaching');
    expect(row).toContain('the Console\'s exact option text is still to be confirmed');
    expect(row).toContain('the owner (c) has confirmed the option\'s exact text in the Console');
    expect(row).not.toContain('until the owner decides');
  });

  it('2: Personalization goes into the first filing only if BE-651 is in the filing SHA, never declared ahead (owner ruling 2026-12-23)', () => {
    expect(read(PLAY).split('\n')).toContain('- [ ] If `BE-651` is not in the filing SHA, remove Personalization from every Console answer and from the common purpose statement; never file it ahead (owner ruling 2026-12-23: Personalization goes into the first filing only if `BE-651` is in the filing SHA).');
    // Declared ahead in the draft only: BE-651's own marker stands exactly while the learning is unwired.
    expect(anyRow('BE-651')).toMatch(/^- \[ \] `BE-651`/);
  });

  it('3: the 20-item cap is asked of Spotify in the DAN-167 letter, and the receipt shows at most 20 until it answers (owner ruling 2026-12-23)', () => {
    expect(anyRow('MB-519')).toContain('show at most 20 until Spotify answers (the question is in the written ask, `DAN-167`) (owner ruling 2026-12-23)');
    const ask = anyRow('DAN-167');
    expect(ask).toContain('until it answers, the receipt shows at most 20 (owner ruling 2026-12-23)');
    expect(ask).toContain('whether the Design Guidelines\' 20-item cap per content set applies to the session receipt, which lists up to 50 tracks (`MB-519`)');
  });
});
