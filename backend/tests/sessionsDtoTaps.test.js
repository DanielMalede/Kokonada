'use strict';

process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'a'.repeat(64);

// C-P8-1 (P8 charter §2): GET /api/sessions sends each row's own taps and an explicit `erased` flag.
// Taps leave the server ONLY for a manual row that holds real taps. biometricHandler stores the single
// placeholder {x:0,y:0} for a heart-rate run and for a mood run with no tap (the schema requires one
// entry), so that fingerprint is not a tap and reads []. A real lone tap at the exact centre is stored
// identically and cannot be told apart, so it reads [] too; a centre tap among others is kept.

const { toSessionDTO } = require('../app/controllers/sessionsController');
const { ERASED_LIVE_MARK } = require('../app/services/privacy/sessionHealthPolicy');

const recent = () => new Date(Date.now() - 3600 * 1000);
const row = (over = {}) => ({
  _id: '650000000000000000000001',
  createdAt: recent(),
  moodKey: 'calm',
  musicProvider: 'spotify',
  biometricSnapshot: { heartRate: null, activity: null },
  contextPrompt: '',
  emotionTaps: [{ x: 0.3, y: -0.4 }],
  ...over,
});

describe('C-P8-1 — taps on GET /api/sessions', () => {
  it('a manual row sends its real taps, in order, as plain {x, y}', () => {
    const dto = toSessionDTO(row({ emotionTaps: [{ x: 0.3, y: -0.4 }, { x: -1, y: 1 }, { x: 0.5, y: 0 }] }));
    expect(dto.source).toBe('manual');
    expect(dto.taps).toEqual([{ x: 0.3, y: -0.4 }, { x: -1, y: 1 }, { x: 0.5, y: 0 }]);
    for (const t of dto.taps) expect(Object.keys(t).sort()).toEqual(['x', 'y']);
  });

  it('the heart branch (a bio: row, stored with the placeholder) sends no taps', () => {
    const dto = toSessionDTO(row({ moodKey: 'bio:peak:running', emotionTaps: [{ x: 0, y: 0 }] }));
    expect(dto.source).toBe('live');
    expect(dto.taps).toEqual([]);
  });

  it('a live row sends no taps even if real-looking taps are stored on it', () => {
    const dto = toSessionDTO(row({ moodKey: 'bio:resting:unknown', emotionTaps: [{ x: 0.3, y: 0.4 }] }));
    expect(dto.taps).toEqual([]);
  });

  it('a manual run with no tap (the placeholder fingerprint) sends no taps', () => {
    expect(toSessionDTO(row({ moodKey: 'calm', emotionTaps: [{ x: 0, y: 0 }] })).taps).toEqual([]);
    // a text-only run (no mood key) is manual too, and stores the same placeholder
    expect(toSessionDTO(row({ moodKey: null, contextPrompt: 'a note', emotionTaps: [{ x: 0, y: 0 }] })).taps).toEqual([]);
  });

  it('a real tap at the exact centre: alone it is the placeholder ([]); among others it is kept', () => {
    expect(toSessionDTO(row({ emotionTaps: [{ x: 0, y: 0 }] })).taps).toEqual([]);
    expect(toSessionDTO(row({ emotionTaps: [{ x: 0, y: 0 }, { x: 0.2, y: 0.2 }] })).taps)
      .toEqual([{ x: 0, y: 0 }, { x: 0.2, y: 0.2 }]);
  });

  it('an erased heart row sends taps [] and erased true; every other row sends erased false', () => {
    const erased = toSessionDTO(row({ moodKey: ERASED_LIVE_MARK, emotionTaps: [{ x: 0, y: 0 }] }));
    expect(erased).toMatchObject({ erased: true, taps: [], source: 'live' });
    expect(toSessionDTO(row()).erased).toBe(false);
    expect(toSessionDTO(row({ moodKey: 'bio:peak:running' })).erased).toBe(false);
  });

  it('a row with no stored taps (missing, null, not an array, empty) sends []', () => {
    for (const emotionTaps of [undefined, null, 'x', 7, {}, []]) {
      expect(toSessionDTO(row({ emotionTaps })).taps).toEqual([]);
    }
  });

  it('malformed entries are dropped; the well-formed ones survive', () => {
    const dto = toSessionDTO(row({
      emotionTaps: [null, { x: NaN, y: 0.1 }, { x: 0.2 }, { x: '0.3', y: 0.3 }, { x: Infinity, y: 0 },
        { x: 0.4, y: 0.5 }, { x: 2, y: 0 }, { x: 0.1, y: -1.5 }],
    }));
    expect(dto.taps).toEqual([{ x: 0.4, y: 0.5 }]);
  });

  it('never sends more than three taps', () => {
    const dto = toSessionDTO(row({ emotionTaps: [{ x: 0.1, y: 0.1 }, { x: 0.2, y: 0.2 }, { x: 0.3, y: 0.3 }, { x: 0.4, y: 0.4 }] }));
    expect(dto.taps).toHaveLength(3);
  });

  it('extra keys on a stored tap never reach the wire', () => {
    const dto = toSessionDTO(row({ emotionTaps: [{ x: 0.1, y: 0.2, _id: 'secret', note: 'leak' }] }));
    expect(dto.taps).toEqual([{ x: 0.1, y: 0.2 }]);
    expect(JSON.stringify(dto.taps)).not.toMatch(/secret|leak/);
  });

  it('a Mongoose subdocument array (a real doc) is read through x and y', () => {
    const sub = (x, y) => ({ x, y, toObject() { return { x, y }; }, $__: {}, isNew: false });
    const dto = toSessionDTO(row({ emotionTaps: [sub(0.25, 0.75)] }));
    expect(dto.taps).toEqual([{ x: 0.25, y: 0.75 }]);
  });
});
