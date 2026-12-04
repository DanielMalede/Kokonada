// The batch stage's window insets as Jest can hold them: the native provider never reports insets under Jest, so a test
// that mounts the B2 or B3 scenes mocks f10batch/windowInsets with a pass-through provider and fixed, non-zero insets (an
// API 35 phone's status bar, 128 px at density 420, and a gesture bar of 24 dp). f10BatchStage.test.tsx holds the real
// module to the provider's insets.
import type { ReactNode } from 'react';

export const WINDOW_INSETS_FIXTURE = { top: 48.76, bottom: 24 } as const;

export const windowInsetsFixture = () => ({
  WindowInsetsProvider: ({ children }: { readonly children?: ReactNode }) => children,
  useWindowInsets: () => WINDOW_INSETS_FIXTURE,
});
