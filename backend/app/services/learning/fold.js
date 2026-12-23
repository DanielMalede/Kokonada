'use strict';

// fold(rows, now) → { [facetKey]: { value, weight, fromMoments, fromAnswers } } (ADR-0019). The learned model
// is this pure function of the live rows and nothing else: a row past its expiresAt counts for nothing even
// before the TTL monitor removes it. value is the weighted mean of the rows' values; weight their sum.

function fold(rows, now = new Date()) {
  const nowMs = new Date(now).getTime();
  const acc = new Map();
  for (const r of rows || []) {
    if (r.expiresAt && new Date(r.expiresAt).getTime() <= nowMs) continue;
    if (!(r.weight > 0) || !Number.isFinite(r.value)) continue;
    let a = acc.get(r.facetKey);
    if (!a) { a = { sum: 0, weight: 0, moments: new Set(), answers: 0 }; acc.set(r.facetKey, a); }
    a.sum += r.value * r.weight;
    a.weight += r.weight;
    a.moments.add(String(r.momentId));
    if (r.kind === 'answer') a.answers += 1;
  }
  const out = {};
  for (const [k, a] of [...acc.entries()].sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))) {
    out[k] = {
      value: Math.round((a.sum / a.weight) * 1e6) / 1e6,
      weight: Math.round(a.weight * 1e6) / 1e6,
      fromMoments: a.moments.size,
      fromAnswers: a.answers,
    };
  }
  return out;
}

module.exports = { fold };
