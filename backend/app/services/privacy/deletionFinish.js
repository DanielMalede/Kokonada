'use strict';

// BE-921: what is left of an account's deletion (H-47) once the account itself is gone: its Device rows, then the receipt's "done".
// The phone reads "done" as "everything is deleted", so the receipt says it only after the rows are gone; until then "pending" is
// true, and the phone tells the person that the server finishes on its own. So it does: twice at once, then a few times later, in
// this process. If the process ends first, the rows go with the phone's own retry (requireToken, ACCOUNT_GONE) or the orphan sweep,
// and the receipt stays "pending".

const Device = require('../../models/Device');
const DeletionReceipt = require('../../models/DeletionReceipt');
const { captureException } = require('../../config/sentry');

const LATER_MS = Object.freeze([1000, 10 * 1000, 60 * 1000, 10 * 60 * 1000]);

async function finish(userId, receiptHash) {
  await Device.deleteMany({ userId });
  await DeletionReceipt.updateOne({ receiptHash }, { $set: { state: 'done' } });
}

function later(userId, receiptHash, i = 0) {
  if (i >= LATER_MS.length) return;
  setTimeout(() => { finish(userId, receiptHash).catch(() => later(userId, receiptHash, i + 1)); }, LATER_MS[i]).unref();
}

/** Never throws: the account is gone, and the person's answer must not say that its deletion failed. */
async function finishDeletion(userId, receiptHash) {
  try {
    await finish(userId, receiptHash).catch(() => finish(userId, receiptHash));
  } catch (err) {
    captureException(err instanceof Error ? err : new Error('deletion finish failed'), { scope: 'deletion.finish' });
    later(userId, receiptHash);
  }
}

module.exports = { finishDeletion, LATER_MS };
