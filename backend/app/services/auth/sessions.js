'use strict';

// The Session every sign-in route answers (docs/contracts/http.md H-31: { token, refreshToken, eraseToken, user }).

const tokenService = require('./tokenService');
const Identity = require('../../models/Identity');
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

// The person as their own phone reads them (a sign-in's answer, H-31, and GET /me): with the phone before this one (BE-850). A
// read of it that fails is no reason to fail either: the line is left out. `googleLinked` is on an email account only (H-69):
// whether Google also opens it.
async function userFor(user, did) {
  const linked = user.ssoProvider === 'password'
    ? { googleLinked: Boolean(await Identity.exists({ provider: 'google', userId: user._id })) } : {};
  return { ...publicUser(user), ...linked, previousPhone: did ? await devices.previousPhone(user._id, did).catch(() => null) : null };
}

// A new refresh family for this phone at the account's epoch `ep` (default: the user document's). `did` is the
// installation or null for a client that sent none; with none there is no erase token. `erase: false`: the request was
// signed for something else (H-42), so none is minted and the one the phone holds stays the current one (SEC-BP-4).
async function issueFor(user, { did = null, ep = userEpoch(user), erase: mint = true } = {}) {
  const s = await tokenService.issueSession(user._id, { ep, did });
  const erase = did && mint ? await devices.mintEraseToken(user._id, did) : null;
  return { token: s.token, refreshToken: s.refreshToken, eraseToken: erase ? erase.eraseToken : null, user: await userFor(user, did) };
}

module.exports = { userFor, issueFor };
