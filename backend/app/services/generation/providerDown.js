'use strict';

// BE-860: when "the music is out for everyone" is true (docs/contracts/socket.md, PROVIDER_DOWN). Two proofs and no third:
//   the pause   the app's shared Spotify pause is on (a 429 on search or discovery, or a stall): nothing is asked for anyone.
//   the tally   every Spotify request of this build failed on Spotify's side: a 5xx, or no answer at all.
// Any other answer (a 401 or 403 of this person, a 404, an empty result) proves Spotify is up. A title look's 429 has a pause
// of its own (BE-747) and is not read here.

const secondsOf = (ms) => Math.max(1, Math.ceil(ms / 1000));

/** Spotify's side failed: a 5xx, or a request that got no answer. A request we cancelled is neither. */
function isProviderFault(err) {
  if (!err || err.code === 'ERR_CANCELED') return false;
  const status = err.response?.status;
  return status ? status >= 500 : err.isAxiosError === true;
}

/** Counts how the requests of one build ended. `end(err)` is a request probe's (spotify.js `probed`), err null for an answer. */
function requestTally() {
  const tally = { answered: 0, failed: 0 };
  return {
    end(err) {
      if (err?.code === 'ERR_CANCELED') return;
      if (isProviderFault(err)) tally.failed += 1; else tally.answered += 1;
    },
    allFailed: () => tally.failed > 0 && tally.answered === 0,
  };
}

/** @returns {{retryAfterSec: number|null}|null} what PROVIDER_DOWN carries, or null when it is not true. */
function providerDown(pause, tally = null) {
  const ms = Math.max(0, pause?.search ?? 0, pause?.discovery ?? 0);
  if (ms > 0) return { retryAfterSec: secondsOf(ms) };
  return tally?.allFailed() ? { retryAfterSec: null } : null;
}

/** set_start's own reading: only the 429 pause, which holds every search. After a stall alone the build may still try. */
const setStartDown = (provider, pause) => (provider === 'spotify' ? providerDown({ search: pause?.search }) : null);

module.exports = { isProviderFault, requestTally, providerDown, setStartDown };
