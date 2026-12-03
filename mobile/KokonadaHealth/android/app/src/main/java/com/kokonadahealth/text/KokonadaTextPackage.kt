package com.kokonadahealth.text

import com.facebook.react.ReactPackage
import com.facebook.react.ViewManagerOnDemandReactPackage
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.internal.featureflags.ReactNativeFeatureFlags
import com.facebook.react.uimanager.ViewManager

/**
 * Registers KokonadaTextViewManager as "RCTText". The bridgeless resolver asks the on-demand packages in list
 * order and keeps the first non-null answer, so this package sits at index 0 of MainApplication's list, ahead of
 * MainReactPackage. When RN's prepared-layout text is on, its view is a ViewGroup with no TextView layout to drop,
 * so this package answers nothing and RN's own manager serves.
 */
class KokonadaTextPackage : ReactPackage, ViewManagerOnDemandReactPackage {

  // The resolver never asks an on-demand package for its eager list; a later package would win it anyway.
  override fun createViewManagers(
    reactContext: ReactApplicationContext,
  ): List<ViewManager<in Nothing, in Nothing>> = emptyList()

  override fun getViewManagerNames(reactContext: ReactApplicationContext): Collection<String> =
    if (preparedTextLayout()) emptyList() else listOf(RCT_TEXT)

  override fun createViewManager(
    reactContext: ReactApplicationContext,
    viewManagerName: String,
  ): ViewManager<in Nothing, in Nothing>? {
    if (viewManagerName != RCT_TEXT || preparedTextLayout()) return null
    return KokonadaTextViewManager()
  }

  private fun preparedTextLayout(): Boolean = ReactNativeFeatureFlags.enablePreparedTextLayout()

  private companion object {
    private const val RCT_TEXT = "RCTText"
  }
}
