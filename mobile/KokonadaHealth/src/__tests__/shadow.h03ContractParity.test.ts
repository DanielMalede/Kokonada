// RA-28: the fake server answers H-03 (GET /api/sets/:setId) for a set it does not hold with the same 404 code the
// real controller sends, so a phone test of "the set is gone" runs on the production answer, not on one the fake
// made up. Reads both files; a change on either side without the other fails here.
import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '../../../..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('H-03 404: the fake server and backend/app/controllers/setsController.js agree', () => {
  it('both name the same code for a set that is not there', () => {
    const real = read('backend/app/controllers/setsController.js');
    const getSet = real.match(/async function getSet\([\s\S]*?\n\}/)?.[0] ?? '';
    const realCode = getSet.match(/status\(404\)\.json\(\{\s*code:\s*'([A-Z_]+)'/)?.[1];
    expect(realCode).toBeTruthy();
    const fake = read('mobile/KokonadaHealth/src/state/v3/__tests__/__fixtures__/fakeServer.ts');
    const h03 = fake.match(/H-03[\s\S]*?fail\(404, '([A-Z_]+)'\)/)?.[1];
    expect(h03).toBe(realCode);
  });

  it('the store\'s resync reads that same code', () => {
    const real = read('backend/app/controllers/setsController.js');
    const realCode = real.match(/async function getSet[\s\S]*?status\(404\)\.json\(\{\s*code:\s*'([A-Z_]+)'/)?.[1];
    const store = read('mobile/KokonadaHealth/src/state/v3/appStore.ts');
    const resync = store.match(/const resyncSet = async[\s\S]*?\n {4}\};/)?.[0] ?? '';
    expect(resync).toContain(`r.code === '${realCode}'`);
  });
});
