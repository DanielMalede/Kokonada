'use strict';

// A module another track ships (track 3's learningRepo and set engine) is loaded on first use, and its absence is told
// apart from a fault (RA-31, RA-32, SEC-380 re-review S2). It is ABSENT only when the specifier Node could not resolve
// is that module itself: the first line of the error names exactly it, in Node's format (`Cannot find module '<spec>'`)
// or Jest's (` from '<requiring file>'` added). A sibling path, a dependency missing inside the module (MODULE_NOT_FOUND
// with the module only in the require stack) or any other throw is rethrown, so an erasure step that needed it is
// recorded as owed, never as an erasure of nothing. `load` is the caller's own literal require (the YouTube seal guard
// follows every module by its literal specifier). Never logs.

function isItselfMissing(err, specifier) {
  if (!err || err.code !== 'MODULE_NOT_FOUND') return false;
  const first = String(err.message).split(/\r?\n/, 1)[0];
  return first === `Cannot find module '${specifier}'` || first.startsWith(`Cannot find module '${specifier}' from '`);
}

function loadOptional(load, specifier) {
  try {
    return load();
  } catch (err) {
    if (isItselfMissing(err, specifier)) return null;
    throw err;
  }
}

module.exports = { loadOptional, isItselfMissing };
