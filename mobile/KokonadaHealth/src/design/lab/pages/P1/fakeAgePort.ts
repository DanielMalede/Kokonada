// The lab's age port: records nothing, sends nothing; the scene shows the page's own states.
import type { AgePort } from '../../../../app/ports/shell.ts';

export const fakeAgePort: AgePort = {
  yearBounds: () => ({ min: 1906, max: 2026 }),
  submit: () => {},
  exit: () => {},
};
