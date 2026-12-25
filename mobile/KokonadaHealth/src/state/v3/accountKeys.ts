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
export const DEL_KEY_PREFIX = 'pebble.del';
export const EXPORT_KEY_PREFIX = 'pebble.exp';
export const TERMS_KEY_PREFIX = 'pebble.terms';

/** A withdrawal an account still owes the server (SEC-378-2). */
export const owedKey = (accountId: string): string => `${OWED_KEY_PREFIX}.${accountId}.v1`;
/** How that withdrawal is going: the sends that did not get through, the first one's time, and when it finished. */
export const withdrawInfoKey = (accountId: string): string => `${WITHDRAW_INFO_KEY_PREFIX}.${accountId}.v1`;
/** RA-5: the notes and deletions an account saved offline, kept until the server took them. */
export const pendingKey = (accountId: string): string => `${PENDING_KEY_PREFIX}.${accountId}.v1`;
/** RA-3: the set this account has playing, so an app kill mid-set can be recovered. */
export const setKey = (accountId: string): string => `${SET_KEY_PREFIX}.${accountId}.v1`;
/** A deletion the server accepted and this phone has not seen finished: its receipt (H-47), to ask with after an app kill. */
export const deletionKey = (accountId: string): string => `${DEL_KEY_PREFIX}.${accountId}.v1`;
/** The export waiting on this phone: the native copy's handle, its size and when it is deleted. Never its content. */
export const exportKey = (accountId: string): string => `${EXPORT_KEY_PREFIX}.${accountId}.v1`;
/** The versions of the terms this account agreed to here and of the last policy notice it was shown. */
export const termsKey = (accountId: string): string => `${TERMS_KEY_PREFIX}.${accountId}.v1`;
