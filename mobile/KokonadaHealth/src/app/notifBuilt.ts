// UI-826: the notifications screen promises only what the phone really posts. Each switch is shown only while its
// notification is built end to end; one that is not stays out of the screen (its saved value and its words stay in
// the store and the catalog, ready for the day it is built).
//  - reminder: WorkManager job + quiet notification (src/app/reminderSync.ts, native ReminderWorker).
//  - requestDone: posted by the outbox worker after the server confirmed (src/app/requestDoneSync.ts).
//  - setReady: NOT built. Android needs a short foreground service to keep a set's build alive with the app in the
//    background (a manifest entry and a notification of its own, whose words no prototype page has), and the store
//    starts the music as soon as the set is ready, which the row's own words ("it doesn't start playing by itself")
//    deny. Until the owner decides both, the row stays out.
export const NOTIF_BUILT = { reminder: true, requestDone: true, setReady: false } as const;
