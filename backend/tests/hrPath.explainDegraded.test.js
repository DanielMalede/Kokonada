'use strict';

// The explain line under a degraded run (R-07's HR path). When the heart rate is withheld (`degraded`), a
// sentence that claims a heart-rate-dependent axis (HR_DEPENDENT_AXES) would be a fabrication, even when that
// axis carries mass from a declared activity prior. Surfaced when the HR path narrowed to rest and movement:
// a movement state claiming exertion then won a mood-only run and spoke.

const { explainFor, explainKeyFor } = require('../app/agents/runtime/knowledge/explain');
const { HR_PATH_STATES, HR_DEPENDENT_AXES } = require('../app/agents/runtime/knowledge/stateTaxonomy');

const fullAxes = () => Object.fromEntries(['arousal', 'stress', 'recovery', 'exertion', 'fatigue', 'circadianAlertness', 'valence']
  .map((a) => [a, { value: 0.5, mass: 0.9 }]));

describe('explain under a degraded run', () => {
  const claiming = HR_PATH_STATES.filter((s) => s.explainTemplate?.claims?.some((c) => HR_DEPENDENT_AXES.includes(c)));
  const silentOnHr = HR_PATH_STATES.filter((s) => s.explainTemplate?.text && !s.explainTemplate.claims.some((c) => HR_DEPENDENT_AXES.includes(c)));

  test('the fixture is not vacuous', () => {
    expect(claiming.length).toBeGreaterThan(0);
  });

  test('a state that claims a heart-rate axis never speaks when the run is degraded, though every axis has mass', () => {
    for (const s of claiming) {
      const affect = { label: s.id, axes: fullAxes(), degraded: 'mood-only' };
      expect([s.id, explainFor(affect), explainKeyFor(affect)]).toEqual([s.id, null, null]);
    }
  });

  test('the same states still speak on a run that is not degraded', () => {
    for (const s of claiming) expect([s.id, explainFor({ label: s.id, axes: fullAxes(), degraded: null })]).toEqual([s.id, s.explainTemplate.text.trim()]);
  });

  test('a state that claims no heart-rate axis still speaks on a degraded run', () => {
    for (const s of silentOnHr) expect([s.id, explainFor({ label: s.id, axes: fullAxes(), degraded: 'mood-only' })]).toEqual([s.id, s.explainTemplate.text.trim()]);
  });
});
