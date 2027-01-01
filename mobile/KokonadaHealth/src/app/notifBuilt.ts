// UI-826: the notifications screen promises only what the phone really posts. Each switch is shown only while its
// notification is built end to end; one that is not stays out of the screen (its saved value and its words stay in
// the store and the catalog, ready for the day it is built).
//  - reminder: WorkManager job + quiet notification (src/app/reminderSync.ts, native ReminderWorker).
//  - requestDone: posted by the outbox worker after the server confirmed (src/app/requestDoneSync.ts).
//  - setReady: posted from the live process when a set becomes ready while the app is away (src/app/setReadySync.ts,
//    native SetReadyNotice); best effort, no foreground service. A tap opens genesis.
export const NOTIF_BUILT = { reminder: true, requestDone: true, setReady: true } as const;
