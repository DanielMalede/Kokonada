'use strict';

const { runTokenHealth } = require('../services/privacy/spotifyRevocation');

// BE-053 (CMP-139): the daily Spotify token-health run — a forced refresh for every linked user, and
// the confirm (unlink + purge) of a revocation made on Spotify's side. All the logic, and its one
// counts-only `[spotifyRevocation]` line, live in services/privacy/spotifyRevocation.js. The payload is
// `{}`; a run with a failed confirm fails the job, so the worker logs it (a failed purge stays owed and
// the daily sessionTrim sweep finishes it).
async function processJob() {
  const result = await runTokenHealth();
  if (result.failures > 0) {
    throw new Error(`spotify token health: ${result.failures} failure(s)`);
  }
  return result;
}

module.exports = { process: processJob };
