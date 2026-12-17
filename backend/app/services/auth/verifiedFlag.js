'use strict';

// SEC-382-1: accounts made before track 6 never stored `emailVerified`. The schemas default it to false, but that
// default is filled in memory only, so a legacy, real, used account would read as an unverified squatter. The rule,
// in one place: a document is unverified ONLY when it explicitly stores `emailVerified: false`. Pass a lean document,
// or a hydrated one (its schema default is then told apart from a stored value).
function explicitlyUnverified(doc) {
  if (!doc) return false;
  if (typeof doc.$isDefault === 'function' && doc.$isDefault('emailVerified')) return false;
  const value = typeof doc.get === 'function' ? doc.get('emailVerified') : doc.emailVerified;
  return value === false;
}

const isVerified = (doc) => Boolean(doc) && !explicitlyUnverified(doc);

module.exports = { explicitlyUnverified, isVerified };
