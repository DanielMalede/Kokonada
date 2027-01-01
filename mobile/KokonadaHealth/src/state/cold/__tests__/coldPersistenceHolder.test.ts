// SA-V2NT-7 (b), RA-16 (MB-541): sign-out resets the emotional state in memory even when no encrypted store was
// opened. Without a store there is no ColdPersistence instance to wipe, and the old holder then did nothing, so the
// next account on the phone inherited the previous one's taps and activity and the socket sent them under its name.
import { store } from '../../store';
import { addTap, setActivity, resetEmotion } from '../emotionSlice';
import { setColdPersistence, wipeColdPersistence } from '../coldPersistenceHolder';

afterEach(() => { setColdPersistence(null); store.dispatch(resetEmotion()); });

describe('wipeColdPersistence with no encrypted store', () => {
  it('still resets the taps and the activity in memory', () => {
    setColdPersistence(null);
    store.dispatch(addTap({ x: 0.2, y: 0.3 }));
    store.dispatch(setActivity('running'));
    expect(store.getState().emotion.taps).toHaveLength(1);
    wipeColdPersistence();
    expect(store.getState().emotion.taps).toEqual([]);
    expect(store.getState().emotion.activity).toBeNull();
  });

  it('with an instance it still wipes through it, once', () => {
    const wipe = jest.fn();
    setColdPersistence({ wipe } as never);
    wipeColdPersistence();
    wipeColdPersistence();
    expect(wipe).toHaveBeenCalledTimes(1);
  });
});
