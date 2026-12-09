// TEST BUILD ONLY — unapproved draft, never ship; owner (c) at M4.
//
// The owner's ruling for the design-v2 full test build (2026-12-08): "draft for display only". P5 shows these words so
// the owner sees the page's look and behaviour on his own phone. None of it is approved, none of it is consent text,
// and none of it is in the catalogs: every key here stays HELD in src/i18n/catalog.{en,he}.ts until M4 (DEC-192 ruling 8,
// item 58). CONSENT_CAPTURE_APPROVED stays false, so nothing on screen can be agreed to: the page shows preview_only.
//
// Sources:
//   · the EN PROPOSAL column of docs/design-v2/pages/B3/P5/spec.md §9 (the R keys and the lab-only keys);
//   · legal.aiDisclosure.short and legal.reader.hint: the PROPOSAL column of the B1 P10 and P1 specs (P5 does not
//     redraft the shared AI line);
//   · the document sections: the spec words no section text, only what the sections must cover (spec §9, brief P5-M1).
//     The sections below follow that outline and state only facts the spec states; every point the owner rules at M4
//     is a ⟦…⟧ placeholder, never a guess.
// Hebrew: the spec has no HE proposal, so the Hebrew face shows these EN words.
// A key with no proposal in the spec (the other intents' subtitles and acks, the what-changed block) is absent here and
// renders as its held ReservedSlot.

import type { P5RKey } from './keys.ts';

export interface DraftSection {
  readonly heading: string;
  readonly paragraphs: readonly string[];
  /** The category list goes here, after the paragraphs (spec §2.1: the categories are what a grant sends). */
  readonly categories?: true;
}

export interface TestBuildDraft {
  readonly keys: Partial<Readonly<Record<P5RKey, string>>>;
  readonly document: readonly DraftSection[];
  /** The category labels by the id the grant sends (spec §9: one-to-one with the Health Connect sheet). */
  readonly categories: Readonly<Record<string, string>>;
}

export const TEST_BUILD_DRAFT_EN: TestBuildDraft = {
  keys: {
    'consent.title.first': 'Let Kokonada use your health data?',
    'consent.title.renew': 'Agree again to keep using health data?',
    'legal.aiDisclosure.short':
      'An AI chooses music from the points you mark and, if you share health data, also estimates your emotional state; it can be wrong.',
    'consent.subtitle.connectHealth': 'You chose to set up Health Connect. Kokonada needs your permission first.',
    'consent.subtitle.renew': 'The terms for health data changed, so Kokonada stopped using your readings until you choose again.',
    'consent.version': 'Version {version}',
    'consent.decline': 'Don\'t agree',
    'consent.agree': 'Agree',
    'consent.error.submit': 'Kokonada couldn\'t confirm your choice. Check your connection, then choose again.',
    'consent.error.submit.renew':
      'Kokonada couldn\'t confirm your choice. If you choose Don\'t agree now, Kokonada also deletes the readings and baseline it kept from before.',
    'consent.error.decline':
      'Kokonada couldn\'t confirm that you didn\'t agree. It will keep trying. Until then, it reads no health data and starts no session.',
    'consent.ack.connectHealth': 'Saved. Next, Health Connect asks what to share.',
    'consent.needsUpdate.clientOld.title': 'Update Kokonada to continue',
    'consent.needsUpdate.clientOld.body': 'This version of Kokonada can\'t record a choice on the current terms. Update Kokonada, then try again.',
    'consent.needsUpdate.serverOld.title': 'Not available right now',
    'consent.needsUpdate.serverOld.body': 'Kokonada can\'t record a choice right now. Try again later.',
    'consent.notice.unavailable': 'You can\'t give this permission in this version of Kokonada. The text below is a proposal and isn\'t in force.',
    'consent.preview.marker': 'Proposed text · not in force',
    'consent.version.proposed': 'Proposed version {version}, not in force',
    'legal.reader.hint': 'Opens in Kokonada.',
  },
  document: [
    {
      heading: 'Who is asking',
      // The controller's name is the owner's at M4: the clause is left out of the test build, never guessed.
      paragraphs: ['Kokonada asks for this permission. You can write to privacy@kokonada.com.'],
    },
    {
      heading: 'What Kokonada does with it',
      paragraphs: [
        'Kokonada uses your health data to keep a personal baseline, to estimate your state from the points you mark and your readings, to choose music, and to show your readings back to you. The number shown on Body is read on your phone.',
      ],
    },
    {
      heading: 'What Kokonada reads',
      paragraphs: ['From Health Connect, Kokonada reads:'],
      categories: true,
    },
    {
      heading: 'When heart rate leaves your phone',
      paragraphs: [
        'Your phone sends heart rate to Kokonada\'s server only while Live is on, or once when you press "from your heart rate". What is sent is stored and feeds the estimate. The Health Connect history sync continues under this permission.',
      ],
    },
    {
      heading: 'Your choice',
      paragraphs: [
        'This is voluntary. If you don\'t agree, mood only keeps working in full, from the points you mark, the activity you choose and the time of day. Without this permission, Kokonada computes no estimate and doesn\'t use your note.',
      ],
    },
    // 'Who else receives it' (recipients and transfers abroad) is the owner's at M4: no draft exists, so the section is left out.
    {
      heading: 'Your rights',
      paragraphs: [
        'You can see and correct your data. You can withdraw any time on your profile, with one button and one confirmation.',
        // The sentence on what withdrawal erases is the owner's at M4: no draft exists, so it is left out.
      ],
    },
  ],
  categories: {
    heart_rate: 'Heart rate',
    resting_heart_rate: 'Resting heart rate',
    hrv: 'Heart-rate variability',
    sleep: 'Sleep',
    historical_access_182d: 'Readings from up to 6 months back',
  },
};
