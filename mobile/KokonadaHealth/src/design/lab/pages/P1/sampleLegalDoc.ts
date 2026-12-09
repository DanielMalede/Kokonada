// The reader's lab document (B1 P1 charter §7, DEC-194 items 88 and 89): a neutral sample, never the policy,
// with a reserved example-domain address (P1-D10). Its marker never enters a catalog.

import type { LegalDoc } from '../../../../app/ports/shell.ts';

export const SAMPLE_MARKER = 'SAMPLE · not the policy';
export const SAMPLE_ADDRESS = 'https://example.org/privacy/';

export const SAMPLE_LEGAL_DOC: LegalDoc = {
  doc: 'privacy',
  language: 'en',
  version: 1,
  dateLabel: '1 January 2000',
  title: 'Sample document',
  sections: [
    { heading: 'First heading', paragraphs: ['A short paragraph of sample text.', 'A longer paragraph that runs over several lines so the reader can be judged at a large font scale, with an address inside it: sample@example.org.'] },
    { heading: 'Second heading', paragraphs: ['Another sample paragraph.'] },
  ],
};
