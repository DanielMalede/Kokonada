// The F10 stage's window insets as Jest can hold them (UI-522, UI-new5): the native listener never reports insets under
// Jest, so a test that mounts F10 scenes mocks f10/stageInsets with a pass-through provider and fixed, non-zero insets (the
// API 35 Pixel 6's status bar, 128 px at density 420, and its gesture bar, 63 px).
import { createContext, type ReactNode } from 'react';

export const STAGE_TOP_FIXTURE = 48.76;
export const STAGE_BOTTOM_FIXTURE = 24;

export const stageInsetsFixture = () => ({
  StageInsetsContext: createContext(null),
  StageInsetsProvider: ({ children }: { readonly children?: ReactNode }) => children,
  useStageInsets: () => ({ top: STAGE_TOP_FIXTURE, bottom: STAGE_BOTTOM_FIXTURE }),
  useStageTop: () => STAGE_TOP_FIXTURE,
});
