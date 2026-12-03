// The F10 stage's window insets as Jest can hold them (UI-522): the native provider never reports insets under Jest, so a
// test that mounts F10 scenes mocks f10/stageInsets with a pass-through provider and a fixed, non-zero top inset (the
// API 35 Pixel 6's status bar, 128 px at density 420).
import type { ReactNode } from 'react';

export const STAGE_TOP_FIXTURE = 48.76;

export const stageInsetsFixture = () => ({
  StageInsetsProvider: ({ children }: { readonly children?: ReactNode }) => children,
  useStageTop: () => STAGE_TOP_FIXTURE,
});
