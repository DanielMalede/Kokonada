'use strict';

const { runTokenHealth } = require('../services/privacy/spotifyRevocation');

// BE-053 (CMP-139): the daily Spotify token-health run — a forced refresh for every linked user, and
// the confirm (unlink + purge) of a revocation made on Spotify's side. All the logic, and its one
// counts-only `[spotifyRevocation]` line, live in services/privacy/spotifyRevocation.js. The payload is
// `{}`; a run with a failed purge fails the job, so the worker logs it (a failed purge stays owed and
// the daily sessionTrim sweep finishes it).
async function processJob() {
  const result = await runTokenHealth();
  // RA-7: only a purge failure fails the job (an erasure left owed). A re-check error erased nothing and
  // is counted in the line (`recheckErrors=`).
  if (result.purgeFailures > 0) {
    throw new Error(`spotify token health: ${result.purgeFailures} purge failure(s)`);
  }
  return result;
}

module.exports = { process: processJob };
