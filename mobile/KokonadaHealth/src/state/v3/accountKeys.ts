// The v3 store's per-account keys in the encrypted on-phone store (SEC-378-2, RA-5, RA-3). They are the account's
// own: kept through a logout and an involuntary end, removed with the account (SEC-378-9).
// Each key ends `.<uid>.v1`, the shape of every other per-account family (profileServices accountKeyPrefixes:
// the prefix is the family and the uid and a dot, so no other account's key shares it). A key that ended at the uid
// would be reachable only by a prefix without the dot, which cannot tell one account from another.

/** The family prefixes, ahead of the uid. */
export const OWED_KEY_PREFIX = 'pebble.wd';
export const WITHDRAW_INFO_KEY_PREFIX = 'pebble.wdinfo';
export const PENDING_KEY_PREFIX = 'pebble.pending';
export const SET_KEY_PREFIX = 'pebble.set';
export const END_KEY_PREFIX = 'pebble.end';
export const DEL_KEY_PREFIX = 'pebble.del';
export const EXPORT_KEY_PREFIX = 'pebble.exp';
export const TERMS_KEY_PREFIX = 'pebble.terms';

/** A withdrawal an account still owes the server (SEC-378-2). */
export const owedKey = (accountId: string): string => `${OWED_KEY_PREFIX}.${accountId}.v1`;
/**
 * MB-854: the withdrawal an ended session left in the phone's outbox: `{ accountId, id, alone }`. One for the phone, not one per
 * account: with nobody signed in there is no account to read a key of. Gone at the next sign-in, when it was sent, and with its account.
 */
export const OWED_LEFT_KEY = 'pebble.wdleft.v1';
/** How that withdrawal is going: the sends that did not get through, the first one's time, and when it finished. */
export const withdrawInfoKey = (accountId: string): string => `${WITHDRAW_INFO_KEY_PREFIX}.${accountId}.v1`;
/** RA-5: the notes and deletions an account saved offline, kept until the server took them. */
export const pendingKey = (accountId: string): string => `${PENDING_KEY_PREFIX}.${accountId}.v1`;
/** RA-3: the set this account has playing, so an app kill mid-set can be recovered. */
export const setKey = (accountId: string): string => `${SET_KEY_PREFIX}.${accountId}.v1`;
/** MB-1020: when that set was last known to play, and when its length runs out. In the family of `setKey`, so it goes with it. */
export const setHeardKey = (accountId: string): string => `${SET_KEY_PREFIX}.${accountId}.heard.v1`;
/** RA-A1: the ends of sets the server has not taken yet: the set id and the reason (owedEnds.ts). */
export const endKey = (accountId: string): string => `${END_KEY_PREFIX}.${accountId}.v1`;
/**
 * A deletion this phone has not seen finished: the receipt of one the server accepted (H-47), to ask with after an app
 * kill, or no receipt while the request still waits in the outbox (RA-A11). Erased when the deletion is confirmed.
 */
export const deletionKey = (accountId: string): string => `${DEL_KEY_PREFIX}.${accountId}.v1`;
/** The export waiting on this phone: the native copy's handle, its size and when it is deleted. Never its content. */
export const exportKey = (accountId: string): string => `${EXPORT_KEY_PREFIX}.${accountId}.v1`;
/** The versions of the terms this account agreed to here and of the last policy notice it was shown. */
export const termsKey = (accountId: string): string => `${TERMS_KEY_PREFIX}.${accountId}.v1`;
