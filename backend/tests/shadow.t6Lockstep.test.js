'use strict';

const fs = require('fs');
const path = require('path');

// RA-3 (#382): every lockstep guard reads the cascade with /(\w+)\.deleteMany\(\s*\{\s*userId\s*\}/. A model deleted
// under any other filter shape is invisible to them, so their green would say nothing about it.
describe('RA-3 · the cascade parsers see every model erasure.js deletes', () => {
  it('Device, EmailChange and AuthCode are each deleted by a plain { userId } filter', () => {
    const src = fs.readFileSync(path.join(__dirname, '../app/services/privacy/erasure.js'), 'utf8');
    const body = src.slice(src.indexOf('async function eraseUserChildData'), src.indexOf('await purgeUserKeys'));
    const parsed = [...body.matchAll(/(\w+)\.deleteMany\(\s*\{\s*userId\s*\}/g)].map((m) => m[1]);
    for (const model of ['Device', 'EmailChange', 'AuthCode']) expect(parsed).toContain(model);
  });

  it('the one-time codes of the account\'s address are deleted by their own { emailHash } filter', () => {
    const src = fs.readFileSync(path.join(__dirname, '../app/services/privacy/erasure.js'), 'utf8');
    expect(src).toMatch(/AuthCode\.deleteMany\(\{ emailHash \}\)/);
  });
});

// RA-1 (#382): the operator script cannot be run by a test, so its source is pinned to erase what the cascade erases.
describe('RA-1 · scripts/gdpr-delete.js erases the three track-6 collections', () => {
  const src = fs.readFileSync(path.join(__dirname, '../scripts/gdpr-delete.js'), 'utf8');

  it.each(['Device', 'EmailChange', 'AuthCode'])('%s is required and deleted by userId', (model) => {
    expect(src).toMatch(new RegExp(`models/${model}'\\)`));
    expect(src).toMatch(new RegExp(`${model}\\.deleteMany\\(\\{ userId \\}\\)`));
  });

  it('AuthCode rows of the account\'s address that carry no userId go too, and the audit line counts the three', () => {
    expect(src).toMatch(/AuthCode\.deleteMany\(\{ emailHash/);
    for (const key of ['devices', 'emailChanges', 'authCodes']) expect(src).toMatch(new RegExp(`${key}:`));
  });

  // BE-917: the sentence reports were deleted and not counted. Every collection the run deletes is in the audit entry.
  it('the audit entry counts what every delete of the run took', () => {
    const run = src.slice(src.indexOf('console.log(`GDPR deletion for userId'));
    const audit = run.slice(run.indexOf('appendAudit('));
    const results = [...run.matchAll(/const (\w+) = (?:\w+ \? )?await \w+\.delete(?:Many|One)\(/g)].map((m) => m[1]);
    expect(results).toEqual(expect.arrayContaining(['resultSentenceReport', 'deviceResult', 'consentResult']));
    // the two AuthCode counts are added into one before the entry
    for (const name of results.filter((n) => !n.startsWith('authCode'))) expect(audit).toContain(`${name}.deletedCount`);
    expect(audit).toContain('sentenceReports:');
  });
});
