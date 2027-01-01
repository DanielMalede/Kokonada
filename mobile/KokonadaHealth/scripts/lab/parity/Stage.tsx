// One state on the stage: the real v3 root over a world of fakes, with the theme, the language, the text size and the motion
// setting given by the walk and not by the phone (nothing on the phone is changed).
import React from 'react';
import { AppProvider } from '../../../src/app/AppContext';
import { SystemInsetsRoot } from '../../../src/app/SystemInsetsRoot';
import { PGProvider } from '../../../src/design/pg/theme/PGProvider';
import { PebbleRoot } from '../../../src/navigation/v3/PebbleRoot';
import type { Lang } from '../../../src/net/wire';
import type { Theme } from './states';
import type { World } from './world';

export type Look = { theme: Theme; lang: Lang; fontScale: number; reducedMotion: boolean };

export function Stage({ world, theme, lang, fontScale, reducedMotion }: Look & { world: World }) {
  return (
    <SystemInsetsRoot face={theme === 'day' ? 'light' : 'dark'}>
      {world.instead ?? (
        <AppProvider store={world.store} theme={theme}>
          <PGProvider theme={theme} direction={lang === 'he' ? 'rtl' : 'ltr'} fontScale={fontScale} reducedMotion={reducedMotion}>
            <PebbleRoot />
          </PGProvider>
        </AppProvider>
      )}
    </SystemInsetsRoot>
  );
}
