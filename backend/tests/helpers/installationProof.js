'use strict';

// A phone for the tests of http.md H-31, H-34 and H-45: a real P-256 key and the Installation it sends. The signed text is
// written out here, not taken from devices.js, so a change of the server's own form fails these tests as it would a phone.

const crypto = require('crypto');

function newPhone() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  return { installationId: crypto.randomUUID(), publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'), privateKey };
}

const signText = (phone, text) => crypto.sign('sha256', Buffer.from(text, 'utf8'), phone.privateKey).toString('base64');

// `nonce`: the text of an H-34 answer. `account`: `google:<sub>`, `password:<email>` or `user:<id>`.
function signedInstallation(phone, { nonce, account, purpose = 'sign_in', model = 'Pixel 8', withKey = true }) {
  const sig = signText(phone, `kokonada:installation:v2\n${purpose}\n${account}\n${nonce}`);
  return { installationId: phone.installationId, ...(withKey ? { publicKey: phone.publicKey } : {}), model, nonce, sig };
}

module.exports = { newPhone, signText, signedInstallation };
