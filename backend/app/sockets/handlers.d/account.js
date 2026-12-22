'use strict';

// Seam SM-2 - track 6's socket handlers: the account events (S-17 auth_revoked through the kokonada:auth channel,
// and the P-28 epoch sweep). An array of register(socket, deps) functions, registered by app/sockets/index.js on
// every connection in the order set, offers, account. Only track 6 edits this file.
const { createAccountHandlers } = require('../../services/auth/accountSocket');

module.exports = createAccountHandlers();
