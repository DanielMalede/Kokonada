import { createLinkIntake, parseIntegrationsLink } from '../linkIntake.ts';

describe('parseIntegrationsLink', () => {
  it.each([
    ['kokonada://integrations?biometric=garmin', 'garminLinked'],
    ['kokonada://integrations/?error=garmin_unconfigured', 'garminUnconfigured'],
    ['kokonada://integrations?error=garmin_state', 'garminError'],
    ['kokonada://integrations?music=spotify', 'spotifyLinked'],
    ['kokonada://integrations?error=spotify_access_denied', 'spotifyCancelled'],
    ['kokonada://integrations?error=spotify_failed', 'spotifyError'],
    ['kokonada://integrations?error=spotify_something_else', 'spotifyError'],
    ['kokonada://integrations?error=whatever', 'other'],
    ['kokonada://integrations', 'other'],
    ['https://example.com/integrations?music=spotify', 'none'],
    ['kokonada://session', 'none'],
  ])('%s -> %s', (url, kind) => {
    expect(parseIntegrationsLink(url).kind).toBe(kind);
  });

  it('a malformed encoding is no signal, never a throw', () => {
    expect(parseIntegrationsLink('kokonada://integrations?error=%E0%A4%A').kind).toBe('other');
    expect(parseIntegrationsLink(undefined).kind).toBe('none');
  });
});

// RA-106: a link triggers only a re-pull. A success notice shows only for an attempt this uid started in this session,
// once the re-pull confirms it. A spoofed link (no attempt) gives 0 notices and 1 re-pull.
describe('createLinkIntake', () => {
  it('no attempt: 1 re-pull, 0 notices, and the confirm says nothing', () => {
    const intake = createLinkIntake();
    const d = intake.deliver('kokonada://integrations?biometric=garmin', 1);
    expect(d).toEqual({ repull: true, confirm: null, notice: null, unconfigured: false });
    expect(intake.confirm('garmin', true, 1)).toBeNull();
  });

  it('an attempt confirmed by the re-pull: exactly one notice', () => {
    const intake = createLinkIntake();
    intake.attempt('spotify', 1);
    const d = intake.deliver('kokonada://integrations?music=spotify', 1);
    expect(d.repull).toBe(true);
    expect(d.confirm).toBe('spotify');
    expect(intake.confirm('spotify', true, 1)).toEqual({ key: 'connect.announce.connected', args: { name: 'Spotify' } });
    expect(intake.confirm('spotify', true, 1)).toBeNull();
  });

  it('an attempt the re-pull does not confirm: no success notice', () => {
    const intake = createLinkIntake();
    intake.attempt('garmin', 1);
    intake.deliver('kokonada://integrations?biometric=garmin', 1);
    expect(intake.confirm('garmin', false, 1)).toBeNull();
  });

  it('an attempt by A, then a link after the switch to B: 0 notices', () => {
    const intake = createLinkIntake();
    intake.attempt('garmin', 1);
    const d = intake.deliver('kokonada://integrations?biometric=garmin', 2);
    expect(d.confirm).toBeNull();
    expect(d.notice).toBeNull();
    expect(intake.confirm('garmin', true, 2)).toBeNull();
  });

  it('a Spotify failure after an attempt: the provider-neutral notice; without one, nothing', () => {
    const intake = createLinkIntake();
    expect(intake.deliver('kokonada://integrations?error=spotify_failed', 1).notice).toBeNull();
    intake.attempt('spotify', 1);
    expect(intake.deliver('kokonada://integrations?error=spotify_failed', 1).notice).toEqual({ key: 'shell.link.notConnected' });
  });

  it('a Spotify cancel is silent and clears the attempt', () => {
    const intake = createLinkIntake();
    intake.attempt('spotify', 1);
    expect(intake.deliver('kokonada://integrations?error=spotify_access_denied', 1).notice).toBeNull();
    intake.deliver('kokonada://integrations?music=spotify', 1);
    expect(intake.confirm('spotify', true, 1)).toBeNull();
  });

  it('a Garmin error after an attempt shows garmin.error; unconfigured shows the line', () => {
    const intake = createLinkIntake();
    intake.attempt('garmin', 1);
    expect(intake.deliver('kokonada://integrations?error=garmin_failed', 1).notice).toEqual({ key: 'connect.garmin.error' });
    expect(intake.deliver('kokonada://integrations?error=garmin_unconfigured', 1).unconfigured).toBe(true);
  });

  it('a link that is not ours does nothing', () => {
    const intake = createLinkIntake();
    expect(intake.deliver('kokonada://session', 1)).toEqual({ repull: false, confirm: null, notice: null, unconfigured: false });
  });

  it('reset drops every attempt', () => {
    const intake = createLinkIntake();
    intake.attempt('spotify', 1);
    intake.reset();
    intake.deliver('kokonada://integrations?music=spotify', 1);
    expect(intake.confirm('spotify', true, 1)).toBeNull();
  });
});

import { LINK_LANE_NAME } from '../linkIntake.ts';

// ROWS_OWED #36: the link-confirm announcement named Spotify for every lane.
describe('LINK_LANE_NAME', () => {
  it('names the lane that was confirmed, never a fixed provider', () => {
    expect(LINK_LANE_NAME.spotify).toBe('Spotify');
    expect(LINK_LANE_NAME.garmin).toBe('Garmin Connect');
  });
});
