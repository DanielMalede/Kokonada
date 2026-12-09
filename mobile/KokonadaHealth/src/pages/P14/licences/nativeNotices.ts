// The hand-curated native list (B3 P14 charter §2 C-P14-1, W1; compliance P14 Must 1): the Android libraries the APK
// links that no npm lockfile lists, so the generator cannot see them. Never empty at the cutover: it names at least the
// Spotify App Remote SDK 0.8.0, AndroidX and Kotlin, RxAndroidBle, Play services and Skia.
//
// Each entry cites a canonical text by SPDX id (notices.generated.ts LICENCE_TEMPLATES) with its own copyright
// lines, or carries its own text where the licence is not an open-source one (Play services). Versions are the ones
// the build files pin (modules/spotify-remote/android/build.gradle, android/build.gradle); null where the version is
// resolved by Gradle from another library and is not pinned in this tree. A Gradle-resolved library left off this
// list cannot be drawn (charter §7); the cutover's dependency report re-checks it.

export interface NativeNotice {
  readonly name: string;
  readonly version: string | null;
  /** An SPDX id, or a LicenseRef- for a licence that is not open source. */
  readonly licence: string;
  readonly copyright: readonly string[];
  /** The canonical text it cites (a key of LICENCE_TEMPLATES), or null when `text` is its own. */
  readonly template: 'Apache-2.0' | 'BSD-3-Clause' | 'MIT' | null;
  readonly text?: string;
}

const META = 'Copyright (c) Meta Platforms, Inc. and affiliates.';

export const NATIVE_NOTICES: readonly NativeNotice[] = [
  { name: 'AndroidX', version: null, licence: 'Apache-2.0', copyright: ['Copyright (C) The Android Open Source Project'], template: 'Apache-2.0' },
  { name: 'Fresco', version: null, licence: 'MIT', copyright: [META], template: 'MIT' },
  {
    name: 'Google Play services',
    version: null,
    licence: 'LicenseRef-Android-SDK-License',
    copyright: ['Copyright (c) Google LLC'],
    template: null,
    text: 'Google Play services are licensed under the Android Software Development Kit License Agreement: https://developer.android.com/studio/terms',
  },
  { name: 'Gson', version: '2.10.1', licence: 'Apache-2.0', copyright: ['Copyright (C) 2008 Google Inc.'], template: 'Apache-2.0' },
  { name: 'Hermes', version: null, licence: 'MIT', copyright: [META], template: 'MIT' },
  { name: 'Kotlin Standard Library', version: '2.2.0', licence: 'Apache-2.0', copyright: ['Copyright 2010-2025 JetBrains s.r.o. and Kotlin Programming Language contributors.'], template: 'Apache-2.0' },
  { name: 'MMKV', version: null, licence: 'BSD-3-Clause', copyright: ['Copyright (C) 2018 THL A29 Limited, a Tencent company.'], template: 'BSD-3-Clause' },
  { name: 'OkHttp', version: null, licence: 'Apache-2.0', copyright: ['Copyright (C) Square, Inc.'], template: 'Apache-2.0' },
  { name: 'Okio', version: null, licence: 'Apache-2.0', copyright: ['Copyright (C) Square, Inc.'], template: 'Apache-2.0' },
  { name: 'RxAndroidBle', version: null, licence: 'Apache-2.0', copyright: ['Copyright 2016 Polidea Sp. z o.o'], template: 'Apache-2.0' },
  { name: 'RxJava', version: null, licence: 'Apache-2.0', copyright: ['Copyright (c) 2016-present, RxJava Contributors.'], template: 'Apache-2.0' },
  { name: 'Skia', version: null, licence: 'BSD-3-Clause', copyright: ['Copyright (c) 2011 Google Inc. All rights reserved.'], template: 'BSD-3-Clause' },
  { name: 'SoLoader', version: null, licence: 'Apache-2.0', copyright: [META], template: 'Apache-2.0' },
  { name: 'Spotify Android Auth', version: '2.1.0', licence: 'Apache-2.0', copyright: ['Copyright (c) Spotify AB'], template: 'Apache-2.0' },
  { name: 'Spotify App Remote SDK', version: '0.8.0', licence: 'Apache-2.0', copyright: ['Copyright (c) Spotify AB'], template: 'Apache-2.0' },
  { name: 'fbjni', version: null, licence: 'Apache-2.0', copyright: [META], template: 'Apache-2.0' },
];
