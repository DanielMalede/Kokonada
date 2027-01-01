package com.kokonadahealth

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.common.assets.ReactFontManager
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.kokonadahealth.background.KokonadaNativePackage
import com.kokonadahealth.text.KokonadaTextPackage

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // First, so its RCTText wins over React Native's (UI-600: underlines lost when a layout is dropped).
          add(0, KokonadaTextPackage())
          // Track 5 (docs/contracts/native.md N-01 to N-05): the set's service, the outbox, the secure window,
          // the Kokonada lock and the strap picker.
          add(KokonadaNativePackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    // The tokens' families, each with its weights (res/font/<family>.xml), so fontFamily 'Heebo' + fontWeight draws the right file.
    ReactFontManager.getInstance().addCustomFont(this, "Heebo", R.font.heebo)
    ReactFontManager.getInstance().addCustomFont(this, "Bellefair", R.font.bellefair)
    loadReactNative(this)
  }
}
