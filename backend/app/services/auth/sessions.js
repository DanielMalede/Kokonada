'use strict';

// The Session every sign-in route answers (docs/contracts/http.md H-31: { token, refreshToken, eraseToken, user }).

const tokenService = require('./tokenService');
const devices = require('./devices');
const { userEpoch } = require('./epoch');

function publicUser(user) {
  return {
    id: user._id,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    email: user.email,
    wearableProvider: user.wearableProvider,
  };
}

// A new refresh family for this phone at the account's epoch `ep` (default: the user document's). `did` is the
// installation or null for a client that sent none; with none there is no erase token. `erase: false`: the request was
// signed for something else (H-42), so none is minted and the one the phone holds stays the current one (SEC-BP-4).
async function issueFor(user, { did = null, ep = userEpoch(user), erase: mint = true } = {}) {
  const s = await tokenService.issueSession(user._id, { ep, did });
  const erase = did && mint ? await devices.mintEraseToken(user._id, did) : null;
  return { token: s.token, refreshToken: s.refreshToken, eraseToken: erase ? erase.eraseToken : null, user: publicUser(user) };
}

module.exports = { publicUser, issueFor };
