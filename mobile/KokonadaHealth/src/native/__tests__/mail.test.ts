// MB-804: the door to the phone's inbox, and what the manifest may see of other apps for it.
import fs from 'fs';
import path from 'path';
import { NativeModules, Platform } from 'react-native';
import * as Mail from '../mail';

const NM = NativeModules as Record<string, unknown>;
const os = Platform.OS;
beforeEach(() => { (Platform as { OS: string }).OS = 'android'; });
afterEach(() => { delete NM.KokonadaMail; (Platform as { OS: string }).OS = os; });

it('the phone\'s answer, and only a plain yes is one', async () => {
  NM.KokonadaMail = { inboxAvailable: async () => true, openInbox: async () => false };
  expect([await Mail.inboxAvailable(), await Mail.openInbox()]).toEqual([true, false]);
  NM.KokonadaMail = { inboxAvailable: async () => 'yes', openInbox: async () => { throw new Error('none'); } };
  expect([await Mail.inboxAvailable(), await Mail.openInbox()]).toEqual([false, false]);
});

it('no module: no inbox', async () => {
  expect([await Mail.inboxAvailable(), await Mail.openInbox()]).toEqual([false, false]);
});

it('the manifest sees the four Spotify packages and apps that are a mail inbox, and nothing else', () => {
  const xml = fs.readFileSync(path.join(__dirname, '../../../android/app/src/main/AndroidManifest.xml'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const queries = [...xml.matchAll(/<queries>([\s\S]*?)<\/queries>/g)].map((m) => m[1]).join('');
  const elements = [...queries.matchAll(/<(\w+)([^>]*?)\/?>/g)].map((m) => `${m[1]} ${/android:name="([^"]+)"/.exec(m[2])?.[1] ?? ''}`.trim());
  expect(elements).toEqual([
    'package com.spotify.music', 'package com.spotify.music.debug', 'package com.spotify.music.canary', 'package com.spotify.music.partners',
    'intent', 'action android.intent.action.MAIN', 'category android.intent.category.APP_EMAIL',
  ]);
  expect(xml).not.toContain('QUERY_ALL_PACKAGES');
});
